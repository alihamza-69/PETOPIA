import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'core/config.dart';
import 'core/theme.dart';
import 'models/models.dart';
import 'screens/auth_screen.dart';
import 'screens/home_shell.dart';
import 'services/api_service.dart';
import 'state/cart_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  if (AppConfig.isConfigured) {
    await Supabase.initialize(
      url: AppConfig.supabaseUrl,
      publishableKey: AppConfig.supabasePublishableKey,
    );
  }

  runApp(const PetopiaApp());
}

class PetopiaApp extends StatelessWidget {
  const PetopiaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Petopia',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      home: AppConfig.isConfigured
          ? const AuthGate()
          : const _MissingConfigScreen(),
    );
  }
}

class _MissingConfigScreen extends StatelessWidget {
  const _MissingConfigScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: EmptyMessage(
        title: 'Supabase Configuration Missing',
        subtitle:
            'Run the app with: flutter run --dart-define-from-file=.env\n(copy .env.example to .env with SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY).',
      ),
    );
  }
}

class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  final CartController _cart = CartController();
  Future<UserProfile?>? _profileFuture;

  @override
  void initState() {
    super.initState();
    _loadProfileIfSignedIn();
  }

  void _loadProfileIfSignedIn() {
    if (Supabase.instance.client.auth.currentSession != null) {
      _profileFuture = ApiService.instance.fetchMyProfile();
    } else {
      _profileFuture = null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<AuthState>(
      stream: Supabase.instance.client.auth.onAuthStateChange,
      builder: (context, snapshot) {
        final session = Supabase.instance.client.auth.currentSession;
        if (session == null) {
          _profileFuture = null;
          return AuthScreen(
            onAuthenticated: () => setState(_loadProfileIfSignedIn),
          );
        }

        _profileFuture ??= ApiService.instance.fetchMyProfile();
        return FutureBuilder<UserProfile?>(
          future: _profileFuture,
          builder: (context, profSnap) {
            if (profSnap.connectionState == ConnectionState.waiting) {
              return const Scaffold(
                body: Center(child: CircularProgressIndicator()),
              );
            }
            final profile = profSnap.data;
            if (profSnap.hasError || profile == null) {
              return Scaffold(
                body: EmptyMessage(
                  title: 'Could not load profile',
                  subtitle: profSnap.hasError
                      ? 'Network or database error. Please retry.'
                      : 'Please retry or sign out and log in again.',
                  action: Wrap(
                    spacing: 10,
                    children: [
                      FilledButton(
                        onPressed: () => setState(_loadProfileIfSignedIn),
                        child: const Text('Retry'),
                      ),
                      OutlinedButton(
                        onPressed: () => Supabase.instance.client.auth.signOut(),
                        child: const Text('Sign out'),
                      ),
                    ],
                  ),
                ),
              );
            }
            return HomeShell(
              profile: profile,
              cart: _cart,
              onProfileUpdated: () => setState(_loadProfileIfSignedIn),
              onSignOut: () async {
                _cart.clear();
                await Supabase.instance.client.auth.signOut();
                if (mounted) setState(() => _profileFuture = null);
              },
            );
          },
        );
      },
    );
  }
}
