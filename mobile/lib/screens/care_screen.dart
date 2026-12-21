import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../core/formatters.dart';

class CareScreen extends StatefulWidget {
  const CareScreen({super.key});
  @override
  State<CareScreen> createState() => _CareScreenState();
}

class _CareScreenState extends State<CareScreen> {
  final db = Supabase.instance.client;
  final notes = TextEditingController(),
      amount = TextEditingController(),
      reason = TextEditingController();
  List<Pet> pets = [];
  List<Map<String, dynamic>> entries = [],
      slots = [],
      visits = [],
      clinics = [];
  Pet? pet;
  bool busy = false;
  String? error;
  String kind = 'Meal';
  DateTime date = DateTime.now();
  @override
  void initState() {
    super.initState();
    run(() async {});
  }

  @override
  void dispose() {
    notes.dispose();
    amount.dispose();
    reason.dispose();
    super.dispose();
  }

  Future<void> run(Future<void> Function() task) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await task();
      final list = await ApiService.instance.fetchMyPets();
      final rows = await db.from('care_entries').select().order('day');
      final available = await db.rpc('available_slots');
      final directory = await db
          .from('vet_profiles')
          .select()
          .eq('approved', true);
      final bookings = await db
          .from('appointments')
          .select('*,appointment_slots(starts_at)')
          .eq('owner_id', db.auth.currentUser!.id);
      if (!mounted) return;
      setState(() {
        pets = list;
        pet =
            pets.where((p) => p.id == pet?.id).firstOrNull ?? pets.firstOrNull;
        entries = rows;
        slots = List<Map<String, dynamic>>.from(available);
        clinics = directory;
        visits = bookings;
      });
    } catch (e) {
      if (mounted) setState(() => error = friendlyError(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> scan() async {
    final photo = await ImagePicker().pickImage(
      source: ImageSource.camera,
      maxWidth: 2000,
    );
    if (photo == null || !mounted) return;
    final ocr = TextRecognizer(script: TextRecognitionScript.latin);
    try {
      final result = await ocr.processImage(
        InputImage.fromFilePath(photo.path),
      );
      if (mounted) {
        setState(() {
          kind = 'Scan';
          notes.text = result.text;
        });
      }
    } finally {
      await ocr.close();
    }
  }

  Future<void> save() async {
    if (notes.text.trim().isEmpty) throw Exception('Enter details first.');
    final value = double.tryParse(amount.text);
    final numeric = ['Weight', 'Expense'].contains(kind);
    if (numeric && (value == null || !value.isFinite || value <= 0)) {
      throw Exception('Enter a positive amount.');
    }
    await db.from('care_entries').insert({
      'pet_id': pet!.id,
      'title': notes.text.trim(),
      'kind': kind,
      'day': date.toIso8601String().substring(0, 10),
      'amount': numeric ? value : null,
    });
    if (mounted) {
      notes.clear();
      amount.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final conflicts = (pet?.allergies ?? '')
        .toLowerCase()
        .split(RegExp(r'[,;/\n]'))
        .map((s) => s.trim())
        .where((s) => s.length > 1 && notes.text.toLowerCase().contains(s));
    return Scaffold(
      appBar: AppBar(
        title: const Text('Care journal'),
        actions: [
          IconButton(
            onPressed: busy ? null : () => run(() async {}),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          if (busy) const LinearProgressIndicator(),
          if (error != null)
            Text(
              error!,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          if (pet == null && !busy)
            const Text('Add a pet in My Pets to get started.'),
          if (pet != null) ...[
            Wrap(
              spacing: 8,
              children: [
                for (final p in pets)
                  ChoiceChip(
                    label: Text(p.name),
                    selected: p.id == pet!.id,
                    onSelected: busy
                        ? null
                        : (_) => setState(() {
                            pet = p;
                            notes.clear();
                            amount.clear();
                            reason.clear();
                          }),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: busy ? null : () => run(scan),
              icon: const Icon(Icons.camera_alt_outlined),
              label: const Text('Scan a food label'),
            ),
            DropdownButton<String>(
              isExpanded: true,
              value: kind,
              items: [
                for (final name in [
                  'Meal',
                  'Refill',
                  'Vaccination',
                  'Medication',
                  'Weight',
                  'Expense',
                  'Record',
                  'Scan',
                ])
                  DropdownMenuItem(value: name, child: Text(name)),
              ],
              onChanged: busy ? null : (v) => setState(() => kind = v!),
            ),
            TextField(
              controller: notes,
              enabled: !busy,
              maxLines: 4,
              minLines: 1,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(
                labelText: 'Details or reviewed label',
              ),
            ),
            if (kind == 'Scan')
              Text(
                'Review OCR errors. Exact allergy matches: ${conflicts.isEmpty ? "none detected" : conflicts.join(", ")}. This cannot confirm safety.',
              ),
            if (kind == 'Weight' || kind == 'Expense')
              TextField(
                controller: amount,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: InputDecoration(
                  labelText: kind == 'Weight' ? 'kg' : 'PKR',
                ),
              ),
            TextButton(
              onPressed: busy
                  ? null
                  : () async {
                      final chosen = await showDatePicker(
                        context: context,
                        initialDate: date,
                        firstDate: DateTime(2000),
                        lastDate: DateTime(2100),
                      );
                      if (chosen != null && mounted) {
                        setState(() => date = chosen);
                      }
                    },
              child: Text(date.toIso8601String().substring(0, 10)),
            ),
            FilledButton(
              onPressed: busy ? null : () => run(save),
              child: const Text('Save entry'),
            ),
            for (final e in entries.where((e) => e['pet_id'] == pet!.id))
              Card(
                child: ListTile(
                  title: Text(e['title']),
                  subtitle: Text(
                    "${e['day']} · ${e['kind']} ${e['amount'] ?? ''}",
                  ),
                  trailing: e['done'] == true
                      ? const Icon(Icons.check)
                      : IconButton(
                          icon: const Icon(Icons.check_circle_outline),
                          onPressed: busy
                              ? null
                              : () => run(() async {
                                  await db
                                      .from('care_entries')
                                      .update({'done': true})
                                      .eq('id', e['id']);
                                }),
                        ),
                ),
              ),
            const Divider(),
            Text(
              'Vet visits · demo only',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            for (final a in visits.where((e) => e['pet_id'] == pet!.id))
              ListTile(
                title: Text(a['reason']),
                subtitle: Text(
                  "${a['status']} · ${a['appointment_slots']?['starts_at'] ?? ''}",
                ),
              ),
            if (slots.isEmpty) const Text('No slots available.'),
            if (slots.isNotEmpty)
              TextField(
                controller: reason,
                decoration: const InputDecoration(
                  labelText: 'Reason for visit',
                ),
              ),
            for (final s in slots)
              ListTile(
                title: Text(
                  clinics
                          .where((v) => v['id'] == s['vet_id'])
                          .firstOrNull?['clinic'] ??
                      'Clinic',
                ),
                subtitle: Text(
                  DateTime.parse(s['starts_at']).toLocal().toString(),
                ),
                trailing: TextButton(
                  onPressed: busy
                      ? null
                      : () => run(() async {
                          if (reason.text.trim().isEmpty) {
                            throw Exception('Enter a reason');
                          }
                          await db.from('appointments').insert({
                            'slot_id': s['id'],
                            'pet_id': pet!.id,
                            'reason': reason.text.trim(),
                          });
                          if (mounted) reason.clear();
                        }),
                  child: const Text('Book'),
                ),
              ),
          ],
        ],
      ),
    );
  }
}
