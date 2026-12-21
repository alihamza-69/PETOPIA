import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../core/config.dart';
import '../core/formatters.dart';
import '../core/theme.dart';

enum _Mode { login, register, reset }

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _name = TextEditingController();
  _Mode _mode = _Mode.login;
  String _role = 'owner';
  bool _busy = false;
  bool _visible = false;
  String? _error;
  bool _sent = false;

  @override
  void dispose() {
    _name.dispose();
    _password.dispose();
    _email.dispose();
    super.dispose();
  }

  void _switch(_Mode mode) {
    if (_busy) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _mode = mode;
      _password.clear();
      _error = null;
      _sent = _visible = false;
    });
  }

  Future<void> _submit() async {
    if (_busy || _sent || !_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    FocusScope.of(context).unfocus();
    final auth = Supabase.instance.client.auth;
    final email = _email.text.trim();
    try {
      if (_mode == _Mode.reset) {
        await auth.resetPasswordForEmail(
          email,
          redirectTo: AppConfig.recoveryUrl,
        );
        if (mounted) setState(() => _sent = true);
        return;
      }
      final res = _mode == _Mode.login
          ? await auth.signInWithPassword(
              email: email,
              password: _password.text,
            )
          : await auth.signUp(
              email: email,
              emailRedirectTo: Uri.parse(
                AppConfig.recoveryUrl,
              ).resolve('/login').toString(),
              password: _password.text,
              data: {'full_name': _name.text.trim(), 'role': _role},
            );
      if (!mounted) return;
      if (res.session == null && _mode == _Mode.register) {
        setState(() {
          _password.clear();
          _sent = true;
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = switch (e) {
          AuthException(code: 'email_not_confirmed') =>
            'Confirm your email using the link in your inbox before logging in.',
          AuthException(code: 'invalid_credentials') =>
            'Incorrect email or password.',
          AuthException(code: 'user_already_exists' || 'email_exists') =>
            'This email is already registered. Log in instead.',
          AuthException(statusCode: '429') =>
            'Too many requests. Please try again later.',
          _ => friendlyError(e),
        };
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final registering = _mode == _Mode.register;
    final reset = _mode == _Mode.reset;
    final (title, subtitle, action) = switch (_mode) {
      _Mode.login => (
        'Welcome back',
        'Log in with your Petopia account.',
        'Log in',
      ),
      _Mode.register => (
        'Create an account',
        'One account for the app and website.',
        'Create account',
      ),
      _Mode.reset => (
        'Reset password',
        'Open the reset link in your browser to choose a new password.',
        'Send reset link',
      ),
    };
    return Scaffold(
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFE0EBFF), Color(0xFFF8FAFF), Color(0xFFE0F7F3)],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(18),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 430),
                child: AutofillGroup(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.pets_rounded,
                            size: 36,
                            color: AppTheme.primaryBlue,
                          ),
                          SizedBox(width: 10),
                          Text(
                            'Petopia',
                            style: TextStyle(
                              fontSize: 28,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -1,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(22),
                          child: Form(
                            key: _form,
                            autovalidateMode:
                                AutovalidateMode.onUserInteractionIfError,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Text(
                                  title,
                                  style: const TextStyle(
                                    fontSize: 24,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: -0.6,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  subtitle,
                                  style: const TextStyle(
                                    color: Color(0xFF52627A),
                                  ),
                                ),
                                const SizedBox(height: 22),
                                if (registering) ...[
                                  SegmentedButton<String>(
                                    showSelectedIcon: false,
                                    segments: const [
                                      ButtonSegment(
                                        value: 'owner',
                                        label: Text('Pet owner'),
                                      ),
                                      ButtonSegment(
                                        value: 'vendor',
                                        label: Text('Vendor'),
                                      ),
                                    ],
                                    selected: {_role},
                                    onSelectionChanged: _busy
                                        ? null
                                        : (s) =>
                                              setState(() => _role = s.first),
                                  ),
                                  const SizedBox(height: 18),
                                  TextFormField(
                                    key: const ValueKey('name'),
                                    controller: _name,
                                    enabled: !_busy,
                                    textCapitalization:
                                        TextCapitalization.words,
                                    textInputAction: TextInputAction.next,
                                    autofillHints: const [AutofillHints.name],
                                    decoration: const InputDecoration(
                                      labelText: 'Full name',
                                      prefixIcon: Icon(Icons.person_outline),
                                    ),
                                    validator: (v) => (v ?? '').trim().isEmpty
                                        ? 'Enter your name'
                                        : null,
                                  ),
                                  const SizedBox(height: 16),
                                ],
                                TextFormField(
                                  key: const ValueKey('email'),
                                  controller: _email,
                                  enabled: !_busy,
                                  autocorrect: false,
                                  autofillHints: const [AutofillHints.email],
                                  textInputAction: reset
                                      ? TextInputAction.done
                                      : TextInputAction.next,
                                  keyboardType: TextInputType.emailAddress,
                                  decoration: const InputDecoration(
                                    labelText: 'Email',
                                    prefixIcon: Icon(Icons.mail_outline),
                                  ),
                                  validator: (v) =>
                                      RegExp(
                                        r'^[^@\s]+@[^@\s]+\.[^@\s]+$',
                                      ).hasMatch((v ?? '').trim())
                                      ? null
                                      : 'Enter a valid email address',
                                  onChanged: (_) {
                                    if (_sent || _error != null) {
                                      setState(() {
                                        _sent = false;
                                        _error = null;
                                      });
                                    }
                                  },
                                  onFieldSubmitted: reset
                                      ? (_) => _submit()
                                      : null,
                                ),
                                if (!reset) ...[
                                  const SizedBox(height: 16),
                                  TextFormField(
                                    key: const ValueKey('password'),
                                    controller: _password,
                                    enabled: !_busy,
                                    obscureText: !_visible,
                                    autocorrect: false,
                                    enableSuggestions: false,
                                    onChanged: (_) {
                                      if (_error != null) {
                                        setState(() => _error = null);
                                      }
                                    },
                                    autofillHints: [
                                      registering
                                          ? AutofillHints.newPassword
                                          : AutofillHints.password,
                                    ],
                                    onFieldSubmitted: (_) => _submit(),
                                    decoration: InputDecoration(
                                      labelText: 'Password',
                                      prefixIcon: const Icon(
                                        Icons.lock_outline,
                                      ),
                                      suffixIcon: IconButton(
                                        tooltip: _visible
                                            ? 'Hide password'
                                            : 'Show password',
                                        icon: Icon(
                                          _visible
                                              ? Icons.visibility_off_outlined
                                              : Icons.visibility_outlined,
                                        ),
                                        onPressed: () => setState(
                                          () => _visible = !_visible,
                                        ),
                                      ),
                                    ),
                                    validator: (v) => (v ?? '').isEmpty
                                        ? 'Enter your password'
                                        : registering && v!.trim().isEmpty
                                        ? 'Password cannot contain only spaces'
                                        : registering && v!.length < 6
                                        ? 'Use at least 6 characters'
                                        : null,
                                  ),
                                ],
                                if (_mode == _Mode.login)
                                  Align(
                                    alignment: Alignment.centerRight,
                                    child: TextButton(
                                      onPressed: _busy
                                          ? null
                                          : () => _switch(_Mode.reset),
                                      child: const Text('Forgot password?'),
                                    ),
                                  ),
                                if (_error != null || _sent) ...[
                                  const SizedBox(height: 12),
                                  NoticeBanner(
                                    _error ??
                                        (registering
                                            ? 'Check your email for a confirmation link, then return here to log in.'
                                            : 'If the account exists, check your email for a reset link.'),
                                    isError: _error != null,
                                  ),
                                ],
                                const SizedBox(height: 16),
                                FilledButton(
                                  onPressed: _busy || _sent ? null : _submit,
                                  child: Text(_busy ? 'Please wait…' : action),
                                ),
                                const SizedBox(height: 8),
                                TextButton(
                                  onPressed: _busy
                                      ? null
                                      : () => _switch(
                                          _mode == _Mode.login
                                              ? _Mode.register
                                              : _Mode.login,
                                        ),
                                  child: Text(
                                    reset
                                        ? 'Back to log in'
                                        : registering
                                        ? 'Already registered? Log in'
                                        : 'Create an account',
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
