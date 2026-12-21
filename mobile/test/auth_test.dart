import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:petopia_mobile/core/theme.dart';
import 'package:petopia_mobile/screens/auth_screen.dart';

void main() {
  testWidgets('Small screen signup, validation, password toggle and recovery', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(theme: AppTheme.light(), home: const AuthScreen()),
    );
    await tester.pumpAndSettle();
    Future<void> tap(Finder target) async {
      await tester.ensureVisible(target);
      await tester.pumpAndSettle();
      await tester.tap(target);
      await tester.pumpAndSettle();
    }

    final email = find.byKey(const ValueKey('email'));
    final password = find.byKey(const ValueKey('password'));
    await tester.enterText(email, 'owner@example.com');
    await tap(find.text('Create an account'));
    expect(find.text('owner@example.com'), findsOneWidget);
    await tap(find.text('Vendor'));
    await tester.enterText(password, 'abc');
    await tap(find.byTooltip('Show password'));
    expect(find.byTooltip('Hide password'), findsOneWidget);
    await tap(find.text('Create account'));
    expect(find.text('Enter your name'), findsOneWidget);
    expect(find.text('Use at least 6 characters'), findsOneWidget);
    await tester.enterText(email, 'owner@example');
    await tester.enterText(password, '      ');
    await tap(find.text('Create account'));
    expect(find.text('Enter a valid email address'), findsOneWidget);
    expect(find.text('Password cannot contain only spaces'), findsOneWidget);
    await tester.enterText(email, 'owner@example.com');
    await tester.enterText(password, 'abc');
    await tap(find.text('Already registered? Log in'));
    expect(find.text('abc'), findsNothing);
    await tap(find.text('Forgot password?'));
    expect(find.text('Send reset link'), findsOneWidget);
    expect(find.text('owner@example.com'), findsOneWidget);
    expect(password, findsNothing);
  });
}
