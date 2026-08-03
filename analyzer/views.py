import json
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.models import User
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.http import JsonResponse
from django.db.models import Count

from .models import CodeAnalysis
from .ai_service import analyze_code

# ---------------------------------------------------------------------------
# Public Pages & Auth
# ---------------------------------------------------------------------------
def home_view(request):
    if request.user.is_authenticated:
        return redirect('dashboard')
    return render(request, 'index.html')


def login_view(request):
    if request.user.is_authenticated:
        return redirect('dashboard')

    if request.method == 'POST':
        identifier = request.POST.get('loginId', '').strip()
        password = request.POST.get('password', '').strip()

        if not identifier or not password:
            messages.error(request, 'Please provide both username/email and password.')
            return render(request, 'login.html')

        # Allow logging in with username or email
        username = identifier
        if '@' in identifier:
            user_obj = User.objects.filter(email__iexact=identifier).first()
            if user_obj:
                username = user_obj.username

        user = authenticate(request, username=username, password=password)

        if user is not None:
            login(request, user)
            return redirect('dashboard')
        else:
            messages.error(request, 'Invalid email/username or password.')

    return render(request, 'login.html')


def register_view(request):
    if request.user.is_authenticated:
        return redirect('dashboard')

    if request.method == 'POST':
        full_name = request.POST.get('name', '').strip()
        username = request.POST.get('username', '').strip()
        email = request.POST.get('email', '').strip()
        password = request.POST.get('password', '').strip()
        confirm_password = request.POST.get('confirm_password', '').strip()

        if not full_name or not username or not email or not password:
            messages.error(request, 'All fields are required.')
            return render(request, 'register.html')

        if password != confirm_password:
            messages.error(request, 'Passwords do not match.')
            return render(request, 'register.html')

        if len(password) < 6:
            messages.error(request, 'Password must be at least 6 characters.')
            return render(request, 'register.html')

        if User.objects.filter(username__iexact=username).exists():
            messages.error(request, 'Username is already taken. Please choose another.')
            return render(request, 'register.html')

        if User.objects.filter(email__iexact=email).exists():
            messages.error(request, 'Email address is already registered.')
            return render(request, 'register.html')

        # Split full name into first and last
        name_parts = full_name.split(' ', 1)
        first_name = name_parts[0]
        last_name = name_parts[1] if len(name_parts) > 1 else ''

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name
        )
        login(request, user)
        messages.success(request, f'Welcome to AI Code Explainer, {user.first_name}!')
        return redirect('dashboard')

    return render(request, 'register.html')


def logout_view(request):
    logout(request)
    messages.info(request, 'You have been logged out.')
    return redirect('home')


# ---------------------------------------------------------------------------
# Protected User Application Views
# ---------------------------------------------------------------------------
@login_required
def dashboard_view(request):
    user_analyses = CodeAnalysis.objects.filter(user=request.user)

    total_analyses = user_analyses.count()

    # Stat counts
    code_explanations = user_analyses.filter(action__iexact='explain').count() + user_analyses.filter(action__icontains='Explain').count()
    errors_found = user_analyses.filter(action__iexact='errors').count() + user_analyses.filter(action__icontains='Errors').count()
    code_fixes = user_analyses.filter(action__iexact='fix').count() + user_analyses.filter(action__icontains='Fix').count()
    optimizations = user_analyses.filter(action__iexact='optimize').count() + user_analyses.filter(action__icontains='Optimize').count()

    recent_analyses = user_analyses[:5]

    # Most used language
    lang_stats = user_analyses.values('language').annotate(count=Count('language')).order_by('-count')
    top_language = lang_stats[0]['language'] if lang_stats else 'Python'

    context = {
        'total_analyses': total_analyses,
        'code_explanations': code_explanations,
        'errors_found': errors_found,
        'code_fixes': code_fixes,
        'optimizations': optimizations,
        'recent_analyses': recent_analyses,
        'top_language': top_language,
        'lang_stats': lang_stats,
    }
    return render(request, 'dashboard.html', context)


@login_required
def explainer_view(request):
    return render(request, 'explainer.html')


@login_required
def history_view(request):
    user_analyses = CodeAnalysis.objects.filter(user=request.user)
    return render(request, 'history.html', {'analyses': user_analyses})


@login_required
def profile_view(request):
    if request.method == 'POST':
        full_name = request.POST.get('name', '').strip()
        email = request.POST.get('email', '').strip()

        if full_name:
            name_parts = full_name.split(' ', 1)
            request.user.first_name = name_parts[0]
            request.user.last_name = name_parts[1] if len(name_parts) > 1 else ''
        if email:
            request.user.email = email
        request.user.save()
        messages.success(request, 'Profile updated successfully!')
        return redirect('profile')

    user_analyses = CodeAnalysis.objects.filter(user=request.user)
    total_analyses = user_analyses.count()
    lang_stats = user_analyses.values('language').annotate(count=Count('language')).order_by('-count')
    top_language = lang_stats[0]['language'] if lang_stats else 'Python'

    full_name = request.user.get_full_name() or request.user.username

    context = {
        'full_name': full_name,
        'total_analyses': total_analyses,
        'top_language': top_language,
    }
    return render(request, 'profile.html', context)


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------
@login_required
def api_analyze(request):
    if request.method != 'POST':
        return JsonResponse({'success': False, 'error': 'Method not allowed. Use POST.'}, status=405)

    try:
        data = json.loads(request.body.decode('utf-8'))
    except Exception:
        data = request.POST

    code = data.get('code', '').strip()
    language = data.get('language', 'Python').strip()
    action = data.get('action', 'explain').strip()

    if not code:
        return JsonResponse({'success': False, 'error': 'Please enter some code to analyze.'}, status=400)

    # Normalize action
    action_map = {
        'explain': 'Explain Code',
        'errors': 'Find Errors',
        'fix': 'Fix Code',
        'optimize': 'Optimize Code'
    }
    display_action = action_map.get(action.lower(), action)

    # Call Gemini AI Service
    ai_result = analyze_code(code=code, language=language, action=action)

    # Save to SQLite Database
    record = CodeAnalysis.objects.create(
        user=request.user,
        language=language,
        code=code,
        action=display_action,
        result=ai_result
    )

    return JsonResponse({
        'success': True,
        'id': record.id,
        'language': language,
        'action': display_action,
        'date': record.created_at.strftime('%b %d, %Y'),
        'result': ai_result
    })


@login_required
def api_delete_history(request, analysis_id):
    if request.method != 'POST':
        return JsonResponse({'success': False, 'error': 'Method not allowed. Use POST.'}, status=405)

    analysis = get_object_or_404(CodeAnalysis, id=analysis_id, user=request.user)
    analysis.delete()
    return JsonResponse({'success': True, 'message': 'Analysis record deleted successfully.'})
