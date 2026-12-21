import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

String formatPrice(num amount) {
  final value = amount.toDouble();
  final formatted = value == value.roundToDouble()
      ? value.toStringAsFixed(0)
      : value.toStringAsFixed(2);
  return 'PKR $formatted';
}

String friendlyError(
  Object error, [
  String fallback = 'Something went wrong.',
]) {
  if (error.toString().contains('SocketException') ||
      error is AuthRetryableFetchException) {
    return 'Couldn’t connect. Check your internet connection and try again.';
  }
  if (error is AuthException) return error.message;
  if (error is PostgrestException) return error.message;
  if (error is StorageException) return error.message;
  if (error is FunctionException) {
    final details = error.details;
    if (details is Map && details['error'] is String) {
      return details['error'] as String;
    }
    return error.reasonPhrase ?? fallback;
  }
  final text = error.toString().replaceFirst('Exception: ', '');
  return text.isNotEmpty ? text : fallback;
}

Color statusColor(String status) {
  switch (status.toLowerCase()) {
    case 'approved':
    case 'delivered':
    case 'paid':
      return const Color(0xFF047857);
    case 'pending':
    case 'processing':
    case 'unpaid':
      return const Color(0xFFB45309);
    case 'rejected':
    case 'cancelled':
    case 'refunded':
      return const Color(0xFFB91C1C);
    default:
      return const Color(0xFF1D4ED8);
  }
}

Color statusBgColor(String status) {
  switch (status.toLowerCase()) {
    case 'approved':
    case 'delivered':
    case 'paid':
      return const Color(0xFFECFDF5);
    case 'pending':
    case 'processing':
    case 'unpaid':
      return const Color(0xFFFFFBEB);
    case 'rejected':
    case 'cancelled':
    case 'refunded':
      return const Color(0xFFFEF2F2);
    default:
      return const Color(0xFFEFF6FF);
  }
}
