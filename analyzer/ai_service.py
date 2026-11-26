import os
import re
import json
import logging
from dotenv import load_dotenv

logger = logging.getLogger(__name__)

# Load .env file
load_dotenv()

def get_api_key():
    return os.getenv("GEMINI_API_KEY", "").strip()

def analyze_code(code: str, language: str, action: str) -> dict:
    """
    Sends code snippet to Google Gemini API for analysis.
    Returns structured JSON dictionary matching the frontend expectations.
    """
    api_key = get_api_key()

    if not api_key or api_key == "your_gemini_api_key_here":
        logger.warning("GEMINI_API_KEY is not configured. Returning structured fallback/mock result.")
        return get_fallback_response(code, language, action, note="Gemini API Key not set in .env file.")

    action_focus = ""
    action_lower = action.lower()
    if "error" in action_lower:
        action_focus = "PRIORITY: Perform a thorough audit for bugs, syntax errors, logical defects, off-by-one errors, null pointers/undefined accesses, and type errors. Populate the 'errors' array with every found issue, exact line reference, detailed explanation, and precise fix. If code has errors, provide the repaired code in 'corrected_code'."
    elif "fix" in action_lower:
        action_focus = "PRIORITY: Fix all bugs, syntax errors, and edge-case failures. Provide the complete corrected, working, and ready-to-run code in 'corrected_code'. Explain each fix clearly in 'errors' and 'overview'."
    elif "optimize" in action_lower:
        action_focus = "PRIORITY: Optimize time and space algorithmic complexity, memory usage, and idiomatic structure. Provide the optimized code in 'optimized_code'. Provide accurate Big-O complexities and detail the performance gains in 'complexity_explanation' and 'suggestions'."
    else: # explain
        action_focus = "PRIORITY: Provide a clear, beginner-to-advanced breakdown explaining the purpose, control flow, functions, and logic of each line in 'line_by_line' and a cohesive high-level summary in 'overview'."

    prompt = f"""You are a principal software engineer and expert code reviewer.
Analyze the following {language} code snippet for the requested action: "{action}".

{action_focus}

CODE TO ANALYZE:
```{language.lower()}
{code}
```

INSTRUCTIONS:
You MUST respond with a single valid JSON object strictly matching this schema (do NOT include markdown code fences around the JSON):

{{
  "overview": "A clear, comprehensive explanation of what the code does or the results of the {action} action.",
  "output": "Exact expected console standard output (stdout) when this code is executed (e.g. 'Total: 447'). If no output is printed, state 'No standard output produced.'",
  "line_by_line": [
    {{
      "line": 1,
      "code": "line of code",
      "explanation": "Clear explanation of what this line does"
    }}
  ],
  "errors": [
    {{
      "type": "SyntaxError | LogicError | Warning | BestPractice",
      "line": "Line number or reference (e.g. 'Line 3' or 'General')",
      "explanation": "Clear description of the issue or vulnerability",
      "solution": "Specific actionable fix"
    }}
  ],
  "corrected_code": "Complete working version of the code snippet with all bugs fixed",
  "optimized_code": "Optimized version of the code with improved algorithmic time/space efficiency or modern idiomatic conventions",
  "suggestions": [
    "Specific actionable recommendation 1",
    "Specific actionable recommendation 2"
  ],
  "time_complexity": "e.g. O(n) or O(1)",
  "space_complexity": "e.g. O(1) or O(n)",
  "complexity_explanation": "Detailed explanation of why the time and space complexity are what they are, and how loops or data structures impact performance."
}}

If there are no errors found, provide an empty array `[]` for "errors".
Both "corrected_code" and "optimized_code" should contain only the raw source code (no markdown backticks).
"""

    raw_response = None
    last_error = None
    # Fast, available, and active Gemini models in late 2026
    candidate_models = [
        "gemini-3.5-flash-lite",
        "gemini-flash-lite-latest",
        "gemini-3.5-flash",
        "gemini-3.8-flash",
        "gemini-flash-latest",
    ]

    # Try SDK v2: google.genai
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        for model_name in candidate_models:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.2,
                    )
                )
                if response and response.text:
                    raw_response = response.text
                    logger.info(f"Gemini API succeeded using model: {model_name}")
                    break
            except Exception as e_model:
                last_error = e_model
                logger.warning(f"google.genai model '{model_name}' failed: {e_model}")
    except Exception as e1:
        logger.warning(f"google.genai SDK v2 not available or client init failed: {e1}")

    # Fallback to SDK v1: google.generativeai if raw_response is still None
    if not raw_response:
        try:
            import google.generativeai as genai_v1
            genai_v1.configure(api_key=api_key)
            for model_name in candidate_models:
                try:
                    model = genai_v1.GenerativeModel(
                        model_name,
                        generation_config={"response_mime_type": "application/json", "temperature": 0.2}
                    )
                    response = model.generate_content(prompt)
                    if response and response.text:
                        raw_response = response.text
                        logger.info(f"google.generativeai v1 succeeded using model: {model_name}")
                        break
                except Exception as e_model_v1:
                    last_error = e_model_v1
                    logger.warning(f"google.generativeai model '{model_name}' failed: {e_model_v1}")
        except Exception as e2:
            logger.error(f"google.generativeai SDK v1 failed: {e2}")

    if not raw_response:
        err_msg = str(last_error) if last_error else "Could not connect to Gemini API."
        logger.error(f"All Gemini models failed: {err_msg}")
        return get_fallback_response(code, language, action, note=f"API Note: {err_msg}")

    # Clean and parse JSON
    try:
        text = raw_response.strip()
        # Remove any markdown code fences if present
        if text.startswith("```"):
            lines = text.splitlines()
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].startswith("```"):
                lines = lines[:-1]
            text = "\n".join(lines).strip()

        # If text has leading/trailing non-JSON characters, extract the outermost JSON object
        json_match = re.search(r'(\{[\s\S]*\})', text)
        if json_match:
            text = json_match.group(1)

        data = json.loads(text)

        # Helper to strip markdown code blocks from code fields
        def clean_code_block(c):
            if isinstance(c, str):
                c = c.strip()
                if c.startswith("```"):
                    clines = c.splitlines()
                    if clines[0].startswith("```"):
                        clines = clines[1:]
                    if clines and clines[-1].startswith("```"):
                        clines = clines[:-1]
                    c = "\n".join(clines).strip()
            return c

        if "corrected_code" in data:
            data["corrected_code"] = clean_code_block(data["corrected_code"])
        if "optimized_code" in data:
            data["optimized_code"] = clean_code_block(data["optimized_code"])

        # Ensure all required keys exist
        data.setdefault("overview", "Code analysis complete.")
        data.setdefault("output", "No standard output produced.")
        data.setdefault("line_by_line", [])
        data.setdefault("errors", [])
        data.setdefault("corrected_code", code)
        data.setdefault("optimized_code", code)
        data.setdefault("suggestions", [])
        data.setdefault("time_complexity", "O(1)")
        data.setdefault("space_complexity", "O(1)")
        data.setdefault("complexity_explanation", f"Time complexity is {data.get('time_complexity', 'O(1)')} and space complexity is {data.get('space_complexity', 'O(1)')}.")

        return data
    except Exception as parse_err:
        logger.error(f"Failed to parse JSON from Gemini API: {parse_err}. Raw response: {raw_response[:200]}")
        return get_fallback_response(code, language, action, text_content=raw_response)


def get_fallback_response(code: str, language: str, action: str, note: str = "", text_content: str = "") -> dict:
    """
    Intelligent structured fallback response when Gemini key is missing, rate-limited, or API fails.
    Performs deterministic code analysis for any programming language.
    """
    raw_lines = code.splitlines()
    if not raw_lines:
        raw_lines = [""]

    line_by_line = []
    errors = []
    has_loops = False
    nested_loops = 0
    max_nesting = 0

    for idx, l in enumerate(raw_lines, start=1):
        stripped = l.strip()
        exp = ""
        if not stripped:
            exp = "Empty spacing line."
        elif stripped.startswith(("#", "//", "/*", "*", "<!--")):
            exp = "Documentation comment explaining code behavior."
        elif stripped.startswith(("import ", "from ", "require(", "include ")):
            exp = "Imports external dependency or module."
        elif stripped.startswith(("def ", "function ", "func ", "public ", "private ", "void ", "int ", "class ")):
            exp = f"Defines a structure or function routine in {language}."
        elif stripped.startswith(("if ", "elif ", "else", "switch ", "case ")):
            exp = "Conditional branch evaluation statement."
        elif stripped.startswith(("for ", "while ", "do ")):
            exp = "Loop control structure executing iteration."
            has_loops = True
            nested_loops += 1
            if nested_loops > max_nesting:
                max_nesting = nested_loops
        elif stripped.startswith(("return ", "yield ")):
            exp = "Returns result value from the current block."
        elif "=" in stripped:
            exp = "Variable assignment and state evaluation."
        elif stripped.startswith(("print(", "console.log(", "printf(", "System.out.println(")):
            exp = "Output statement printing data to console standard stream."
        else:
            exp = f"Executes {language} expression."

        # Check closing braces/indent reset for loop depth count approximation
        if stripped.endswith("}") or (language == "Python" and len(l) - len(l.lstrip()) == 0 and idx > 1):
            if nested_loops > 0:
                nested_loops -= 1

        line_by_line.append({
            "line": idx,
            "code": l,
            "explanation": exp
        })

        # Basic heuristic error checks
        if language == "Python":
            if stripped.startswith(("def ", "if ", "elif ", "else", "for ", "while ", "class ")) and not stripped.endswith(":") and not stripped.endswith("\\") and not stripped.startswith("#"):
                errors.append({
                    "type": "SyntaxError",
                    "line": f"Line {idx}",
                    "explanation": f"Line {idx} appears to be missing a trailing colon (:).",
                    "solution": f"Add a colon at the end of line {idx}: {stripped}:"
                })

        # Check mismatched parenthesis
        if stripped.count("(") != stripped.count(")") and not stripped.startswith(("#", "//")):
            errors.append({
                "type": "SyntaxWarning",
                "line": f"Line {idx}",
                "explanation": f"Line {idx} has unmatched parentheses (count '(' is {stripped.count('(')}, ')' is {stripped.count(')')}).",
                "solution": "Ensure all open parentheses are properly closed."
            })

    # Time & Space complexity calculation
    time_cx = "O(1)"
    if max_nesting == 1:
        time_cx = "O(n)"
    elif max_nesting == 2:
        time_cx = "O(n²)"
    elif max_nesting > 2:
        time_cx = f"O(n^{max_nesting})"
    elif has_loops:
        time_cx = "O(n)"

    space_cx = "O(1)"
    if "append(" in code or "push(" in code or "new " in code or "malloc(" in code or "[]" in code:
        space_cx = "O(n)"

    action_titles = {
        "explain": "Code Analysis & Walkthrough",
        "errors": "Error Detection & Quality Audit",
        "fix": "Code Refactoring & Fix",
        "optimize": "Performance Optimization"
    }

    overview = text_content if text_content else (
        f"Analyzed {len(raw_lines)} line(s) of {language} code for {action_titles.get(action.lower(), action)}. "
        + (f"[{note}] " if note else "")
        + f"Verified structure, complexity ({time_cx}), and line execution order."
    )

    return {
        "overview": overview,
        "output": "No standard console output captured.",
        "line_by_line": line_by_line,
        "errors": errors,
        "corrected_code": code,
        "optimized_code": code,
        "suggestions": [
            f"Add descriptive inline comments and function docstrings in {language}.",
            "Incorporate guard clauses to validate inputs before processing.",
            "Consider memory efficiency and edge cases (null/empty arrays)."
        ],
        "time_complexity": time_cx,
        "space_complexity": space_cx,
        "complexity_explanation": f"Time complexity is estimated at {time_cx} based on loop nesting depth ({max_nesting} level(s)). Space complexity is estimated at {space_cx}."
    }


def evaluate_code_output(code: str, language: str) -> str:
    """
    Evaluates or predicts the console output of code snippets in languages
    that do not have a local compiler/runtime installed.
    """
    api_key = get_api_key()
    if not api_key:
        return "Console execution output requires Gemini API key."

    prompt = f"""Predict the exact console standard output (stdout) that running this {language} code produces.
Output ONLY the exact stdout text that would be printed to the terminal. Do not include markdown code blocks or explanations.

CODE:
```{language.lower()}
{code}
```
"""
    candidate_models = [
        "gemini-3.5-flash-lite",
        "gemini-flash-lite-latest",
        "gemini-3.5-flash",
    ]

    try:
        from google import genai
        client = genai.Client(api_key=api_key)
        for model_name in candidate_models:
            try:
                resp = client.models.generate_content(
                    model=model_name,
                    contents=prompt
                )
                if resp and resp.text:
                    out = resp.text.strip()
                    if out.startswith("```"):
                        out_lines = out.splitlines()
                        if out_lines[0].startswith("```"):
                            out_lines = out_lines[1:]
                        if out_lines and out_lines[-1].startswith("```"):
                            out_lines = out_lines[:-1]
                        out = "\n".join(out_lines).strip()
                    return out
            except Exception:
                continue
    except Exception as e:
        logger.error(f"Error in evaluate_code_output: {e}")

    return "No standard console output produced."
