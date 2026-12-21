class AppConfig {
  static const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const supabasePublishableKey = String.fromEnvironment(
    'SUPABASE_PUBLISHABLE_KEY',
  );
  static String get recoveryUrl => Uri.parse(supabaseUrl).host == '127.0.0.1'
      ? 'http://localhost:5173/reset-password'
      : 'https://petopia-sandy.vercel.app/reset-password';

  static bool get isConfigured =>
      supabaseUrl.isNotEmpty && supabasePublishableKey.isNotEmpty;
}
