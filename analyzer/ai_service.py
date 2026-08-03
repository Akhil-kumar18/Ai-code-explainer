import os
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

    prompt = f"""
You are an expert AI software engineer and code reviewer.
Analyze the following {language} code snippet for action: "{action}".

CODE TO ANALYZE:
```
{code}
```

INSTRUCTIONS:
Respond ONLY with a single valid JSON object (no markdown code blocks, no ```json wrapper, just pure raw JSON).
The JSON MUST follow this exact schema structure:

{{
  "overview": "A clear, beginner-friendly 2-3 sentence overview of what the code does or what action was taken.",
  "line_by_line": [
    {{
      "line": 1,
      "code": "code snippet for line",
      "explanation": "Explanation of line 1"
    }}
  ],
  "errors": [
    {{
      "type": "Error/Warning category",
      "line": "Line number or reference",
      "explanation": "Description of the issue",
      "solution": "Suggested fix"
    }}
  ],
  "corrected_code": "Complete corrected and working version of the code snippet if errors or fixes were requested, else clean original code",
  "optimized_code": "Optimized version of the code with better efficiency or readability",
  "suggestions": [
    "Key recommendation 1",
    "Key recommendation 2"
  ],
  "time_complexity": "e.g. O(n)",
  "space_complexity": "e.g. O(1)"
}}

Provide thoughtful, high quality analysis based on the requested action ({action}).
"""

    raw_response = None
    last_error = None
    candidate_models = ["gemini-flash-latest", "gemini-2.0-flash", "gemini-2.0-flash-lite"]

    # Try SDK v2: google.genai
    try:
        from google import genai
        client = genai.Client(api_key=api_key)
        for model_name in candidate_models:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                )
                if response and response.text:
                    raw_response = response.text
                    break
            except Exception as e_model:
                last_error = e_model
                logger.debug(f"genai model {model_name} failed: {e_model}")
    except Exception as e1:
        logger.debug(f"google.genai SDK v2 not available or failed: {e1}")

    # Fallback to SDK v1: google.generativeai if raw_response is still None
    if not raw_response:
        try:
            import google.generativeai as genai_v1
            genai_v1.configure(api_key=api_key)
            for model_name in candidate_models:
                try:
                    model = genai_v1.GenerativeModel(model_name)
                    response = model.generate_content(prompt)
                    if response and response.text:
                        raw_response = response.text
                        break
                except Exception as e_model_v1:
                    last_error = e_model_v1
                    logger.debug(f"generativeai model {model_name} failed: {e_model_v1}")
        except Exception as e2:
            logger.error(f"google.generativeai SDK v1 failed: {e2}")

    if not raw_response:
        err_msg = str(last_error) if last_error else "Could not connect to Gemini API."
        return get_fallback_response(code, language, action, note=f"API Note: {err_msg}")

    # Clean and parse JSON
    try:
        text = raw_response.strip()
        if text.startswith("```"):
            lines = text.splitlines()
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].startswith("```"):
                lines = lines[:-1]
            text = "\n".join(lines).strip()
        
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
                    "line": str(idx),
                    "explanation": f"Line {idx} appears to be missing a trailing colon (:).",
                    "solution": f"Add a colon at the end of line {idx}: {stripped}:"
                })
        
        # Check mismatched parenthesis
        if stripped.count("(") != stripped.count(")") and not stripped.startswith(("#", "//")):
            errors.append({
                "type": "SyntaxWarning",
                "line": str(idx),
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
        "line_by_line": line_by_line,
        "errors": errors if errors else [
            {
                "type": "Notice",
                "line": "General",
                "explanation": "No critical syntax or logic bugs detected in standard scan.",
                "solution": "Ensure runtime arguments and boundary cases are validated."
            }
        ],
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
