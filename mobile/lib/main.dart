import 'package:material_ui/material_ui.dart';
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
      // Recovery links are opened by the web app, which cannot read a device PKCE verifier.
      authOptions: const FlutterAuthClientOptions(
        authFlowType: AuthFlowType.implicit,
        detectSessionInUri: false,
      ),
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

class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = Supabase.instance.client.auth;
    return StreamBuilder<AuthState>(
      stream: auth.onAuthStateChange,
      builder: (context, snapshot) {
        final user = auth.currentUser;
        if (user == null) return const AuthScreen();
        return _Account(key: ValueKey(user.id));
      },
    );
  }
}

// A session change must discard the previous user's navigation, cart and profile.
class _Account extends StatefulWidget {
  const _Account({super.key});

  @override
  State<_Account> createState() => _AccountState();
}

class _AccountState extends State<_Account> {
  final _cart = CartController();
  late Future<UserProfile?> _profile = ApiService.instance.fetchMyProfile();

  @override
  void dispose() {
    _cart.dispose();
    super.dispose();
  }

  void _reload() {
    if (mounted) {
      setState(() => _profile = ApiService.instance.fetchMyProfile());
    }
  }

  Future<void> _signOut() async {
    try {
      await Supabase.instance.client.auth.signOut(scope: SignOutScope.local);
    } catch (_) {
      if (mounted) {
        showToast(
          context,
          'Could not log out. Please try again.',
          isError: true,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<UserProfile?>(
      future: _profile,
      builder: (context, snapshot) {
        final profile = snapshot.data;
        if (profile == null &&
            snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(
            body: Center(child: CircularProgressIndicator()),
          );
        }
        if (profile == null || snapshot.hasError) {
          return Scaffold(
            body: EmptyMessage(
              title: 'Could not load profile',
              subtitle: 'Check your connection and try again.',
              action: Wrap(
                spacing: 10,
                children: [
                  FilledButton(onPressed: _reload, child: const Text('Retry')),
                  OutlinedButton(
                    onPressed: _signOut,
                    child: const Text('Log out'),
                  ),
                ],
              ),
            ),
          );
        }
        return HomeShell(
          profile: profile,
          cart: _cart,
          onProfileUpdated: _reload,
          onSignOut: _signOut,
        );
      },
    );
  }
}
