import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/formatters.dart';
import '../core/theme.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key, required this.onAuthenticated});
  final VoidCallback onAuthenticated;

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();

  bool _isLogin = true;
  bool _isForgot = false;
  String _role = 'owner';
  bool _submitting = false;
  String? _message;
  bool _isError = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _message = null;
      _isError = false;
    });

    final auth = Supabase.instance.client.auth;
    try {
      if (_isForgot) {
        await auth.resetPasswordForEmail(_emailCtrl.text.trim());
        setState(() {
          _message = 'If that email exists, a password reset link was sent.';
          _isError = false;
        });
      } else if (_isLogin) {
        await auth.signInWithPassword(
          email: _emailCtrl.text.trim(),
          password: _passwordCtrl.text,
        );
        widget.onAuthenticated();
      } else {
        final res = await auth.signUp(
          email: _emailCtrl.text.trim(),
          password: _passwordCtrl.text,
          data: {
            'full_name': _nameCtrl.text.trim(),
            'role': _role == 'vendor' ? 'vendor' : 'owner',
          },
        );
        if (res.session != null) {
          widget.onAuthenticated();
        } else {
          setState(() {
            _message =
                'Account created! Confirm your email before logging in.';
            _isError = false;
            _isLogin = true;
          });
        }
      }
    } catch (e) {
      setState(() {
        _message = friendlyError(e);
        _isError = true;
      });
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = _isForgot
        ? 'Reset password'
        : _isLogin
            ? 'Welcome to Petopia'
            : 'Create account';

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 38,
                              height: 38,
                              decoration: BoxDecoration(
                                color: AppTheme.primaryBlue,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              alignment: Alignment.center,
                              child: const Text(
                                'P',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 18,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            const Text(
                              'Petopia',
                              style: TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        Text(
                          title,
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Use the same account across website and mobile.',
                          style: TextStyle(
                            fontSize: 13,
                            color: Color(0xFF64748B),
                          ),
                        ),
                        if (_message != null) ...[
                          const SizedBox(height: 14),
                          NoticeBanner(_message!, isError: _isError),
                        ],
                        const SizedBox(height: 16),
                        if (!_isLogin && !_isForgot) ...[
                          SegmentedButton<String>(
                            segments: const [
                              ButtonSegment(
                                value: 'owner',
                                label: Text('Pet Owner'),
                              ),
                              ButtonSegment(
                                value: 'vendor',
                                label: Text('Vendor'),
                              ),
                            ],
                            selected: {_role},
                            onSelectionChanged: (s) =>
                                setState(() => _role = s.first),
                          ),
                          const SizedBox(height: 12),
                          TextFormField(
                            controller: _nameCtrl,
                            decoration:
                                const InputDecoration(labelText: 'Full name'),
                            validator: (v) => (v == null || v.trim().isEmpty)
                                ? 'Required'
                                : null,
                          ),
                          const SizedBox(height: 12),
                        ],
                        TextFormField(
                          controller: _emailCtrl,
                          keyboardType: TextInputType.emailAddress,
                          decoration: const InputDecoration(labelText: 'Email'),
                          validator: (v) =>
                              (v == null || !v.contains('@'))
                                  ? 'Enter a valid email'
                                  : null,
                        ),
                        if (!_isForgot) ...[
                          const SizedBox(height: 12),
                          TextFormField(
                            controller: _passwordCtrl,
                            obscureText: true,
                            decoration:
                                const InputDecoration(labelText: 'Password'),
                            validator: (v) => (v == null || v.length < 6)
                                ? 'Minimum 6 characters'
                                : null,
                          ),
                        ],
                        const SizedBox(height: 18),
                        FilledButton(
                          onPressed: _submitting ? null : _submit,
                          child: Text(
                            _submitting
                                ? 'Please wait...'
                                : _isForgot
                                    ? 'Send reset link'
                                    : _isLogin
                                        ? 'Log in'
                                        : 'Register',
                          ),
                        ),
                        const SizedBox(height: 10),
                        if (!_isForgot && _isLogin)
                          TextButton(
                            onPressed: () => setState(() {
                              _isForgot = true;
                              _message = null;
                            }),
                            child: const Text('Forgot password?'),
                          ),
                        TextButton(
                          onPressed: () => setState(() {
                            if (_isForgot) {
                              _isForgot = false;
                              _isLogin = true;
                            } else {
                              _isLogin = !_isLogin;
                            }
                            _message = null;
                          }),
                          child: Text(
                            _isForgot
                                ? 'Back to log in'
                                : _isLogin
                                    ? 'Need an account? Register'
                                    : 'Already have an account? Log in',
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
      ),
    );
  }
}
