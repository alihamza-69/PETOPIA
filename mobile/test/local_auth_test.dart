import 'package:flutter_test/flutter_test.dart';
import 'package:petopia_mobile/core/config.dart';
import 'package:petopia_mobile/models/models.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

void main() {
  final local = AppConfig.supabaseUrl == 'http://127.0.0.1:54321';
  for (final role in ['owner', 'vendor']) {
    test(
      'Local $role receives an immediate session and can log back in',
      () async {
        final client = SupabaseClient(
          AppConfig.supabaseUrl,
          AppConfig.supabasePublishableKey,
          authOptions: const AuthClientOptions(
            authFlowType: AuthFlowType.implicit,
          ),
        );
        addTearDown(client.dispose);
        final id = DateTime.now().microsecondsSinceEpoch;
        final email = 'qa-$role-$id@example.com';
        final password = 'Local-test-$id!';
        final result = await client.auth.signUp(
          email: email,
          password: password,
          data: {'full_name': 'Test $role', 'role': role},
        );
        expect(result.session, isNotNull);
        await client.auth.signOut(scope: SignOutScope.local);
        final login = await client.auth.signInWithPassword(
          email: email,
          password: password,
        );
        expect(login.user?.id, result.user!.id);
        final row = await client
            .from('profiles')
            .select()
            .eq('id', result.user!.id)
            .single();
        expect(UserProfile.fromMap(row).role, role);
        await client.auth.signOut(scope: SignOutScope.local);
      },
      skip: !local,
    );
  }
}
