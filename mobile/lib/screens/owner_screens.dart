import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import '../core/formatters.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../state/cart_controller.dart';

class PetsScreen extends StatefulWidget {
  const PetsScreen({super.key});

  @override
  State<PetsScreen> createState() => _PetsScreenState();
}

class _PetsScreenState extends State<PetsScreen> {
  List<Pet> _pets = [];
  Map<String, String> _signedUrls = {};
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final pets = await ApiService.instance.fetchMyPets();
      final map = <String, String>{};
      for (final p in pets) {
        final url = await ApiService.instance.getPetSignedUrl(p.imageUrl);
        if (url != null) map[p.id] = url;
      }
      if (!mounted) return;
      setState(() {
        _pets = pets;
        _signedUrls = map;
      });
    } catch (e) {
      if (mounted) setState(() => _error = friendlyError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openForm([Pet? pet]) async {
    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _PetFormSheet(pet: pet),
    );
    if (saved == true) _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openForm(),
        icon: const Icon(Icons.add),
        label: const Text('Add Pet'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
            ? Padding(
                padding: const EdgeInsets.all(16),
                child: NoticeBanner(_error!, isError: true),
              )
            : _pets.isEmpty
            ? EmptyMessage(
                title: 'No pets added yet',
                subtitle:
                    'Add your cat or dog to use AI nutrition recommendations.',
                action: FilledButton(
                  onPressed: () => _openForm(),
                  child: const Text('Add Pet'),
                ),
              )
            : ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
                itemCount: _pets.length,
                separatorBuilder: (_, __) => const SizedBox(height: 12),
                itemBuilder: (context, index) {
                  final pet = _pets[index];
                  final url = _signedUrls[pet.id];
                  return Card(
                    child: ListTile(
                      contentPadding: const EdgeInsets.all(12),
                      leading: CircleAvatar(
                        radius: 28,
                        backgroundColor: const Color(0xFFEFF6FF),
                        backgroundImage: url != null ? NetworkImage(url) : null,
                        child: url == null
                            ? const Icon(
                                Icons.pets,
                                color: AppTheme.primaryBlue,
                              )
                            : null,
                      ),
                      title: Text(
                        '${pet.name} (${pet.species})',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      subtitle: Text(
                        '${pet.breed.isEmpty ? "Mixed" : pet.breed} · ${pet.age}y · ${pet.weight}kg'
                        '${pet.allergies.isNotEmpty ? "\nAllergies: ${pet.allergies}" : ""}',
                      ),
                      trailing: PopupMenuButton<String>(
                        onSelected: (value) async {
                          if (value == 'edit') {
                            _openForm(pet);
                          } else if (value == 'delete') {
                            try {
                              await ApiService.instance.deletePet(pet.id);
                              _load();
                            } catch (e) {
                              if (mounted && context.mounted) {
                                showToast(
                                  context,
                                  friendlyError(e),
                                  isError: true,
                                );
                              }
                            }
                          }
                        },
                        itemBuilder: (_) => const [
                          PopupMenuItem(value: 'edit', child: Text('Edit')),
                          PopupMenuItem(value: 'delete', child: Text('Delete')),
                        ],
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}

class _PetFormSheet extends StatefulWidget {
  const _PetFormSheet({this.pet});
  final Pet? pet;

  @override
  State<_PetFormSheet> createState() => _PetFormSheetState();
}

class _PetFormSheetState extends State<_PetFormSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtrl;
  late final TextEditingController _breedCtrl;
  late final TextEditingController _ageCtrl;
  late final TextEditingController _weightCtrl;
  late final TextEditingController _allergiesCtrl;
  late final TextEditingController _prefsCtrl;
  late String _species;
  late String _gender;
  XFile? _pickedImage;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final p = widget.pet;
    _nameCtrl = TextEditingController(text: p?.name ?? '');
    _breedCtrl = TextEditingController(text: p?.breed ?? '');
    _ageCtrl = TextEditingController(text: p?.age.toString() ?? '1');
    _weightCtrl = TextEditingController(text: p?.weight.toString() ?? '5');
    _allergiesCtrl = TextEditingController(text: p?.allergies ?? '');
    _prefsCtrl = TextEditingController(text: p?.dietaryPreferences ?? '');
    _species = p?.species ?? 'Dog';
    _gender = p?.gender ?? 'Male';
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _breedCtrl.dispose();
    _ageCtrl.dispose();
    _weightCtrl.dispose();
    _allergiesCtrl.dispose();
    _prefsCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    try {
      String? imageUrl = widget.pet?.imageUrl;
      if (_pickedImage != null) {
        imageUrl = await ApiService.instance.uploadPickedImage(
          bucket: 'pet-images',
          file: _pickedImage!,
        );
      }
      await ApiService.instance.savePet({
        'name': _nameCtrl.text.trim(),
        'species': _species,
        'breed': _breedCtrl.text.trim(),
        'age': double.parse(_ageCtrl.text.trim()),
        'weight': double.parse(_weightCtrl.text.trim()),
        'gender': _gender,
        'allergies': _allergiesCtrl.text.trim(),
        'dietary_preferences': _prefsCtrl.text.trim().isEmpty
            ? null
            : _prefsCtrl.text.trim(),
        'image_url': imageUrl,
      }, petId: widget.pet?.id);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        16,
        16,
        16,
        MediaQuery.of(context).viewInsets.bottom + 16,
      ),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                widget.pet == null ? 'Add Pet' : 'Edit Pet',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _nameCtrl,
                decoration: const InputDecoration(labelText: 'Pet name'),
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'Required' : null,
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _species,
                      decoration: const InputDecoration(labelText: 'Species'),
                      items: const [
                        DropdownMenuItem(value: 'Dog', child: Text('Dog')),
                        DropdownMenuItem(value: 'Cat', child: Text('Cat')),
                      ],
                      onChanged: (v) => setState(() => _species = v ?? 'Dog'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _gender,
                      decoration: const InputDecoration(labelText: 'Gender'),
                      items: const [
                        DropdownMenuItem(value: 'Male', child: Text('Male')),
                        DropdownMenuItem(
                          value: 'Female',
                          child: Text('Female'),
                        ),
                        DropdownMenuItem(
                          value: 'Unknown',
                          child: Text('Unknown'),
                        ),
                      ],
                      onChanged: (v) => setState(() => _gender = v ?? 'Male'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _breedCtrl,
                decoration: const InputDecoration(labelText: 'Breed'),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _ageCtrl,
                      keyboardType: const TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                      decoration: const InputDecoration(
                        labelText: 'Age (years)',
                      ),
                      validator: (v) {
                        final n = double.tryParse(v ?? '');
                        return (n == null || n < 0 || n > 40) ? '0–40' : null;
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _weightCtrl,
                      keyboardType: const TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                      decoration: const InputDecoration(
                        labelText: 'Weight (kg)',
                      ),
                      validator: (v) {
                        final n = double.tryParse(v ?? '');
                        return (n == null || n <= 0 || n > 150)
                            ? '0.1–150'
                            : null;
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _allergiesCtrl,
                decoration: const InputDecoration(
                  labelText: 'Allergies (comma-separated)',
                ),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _prefsCtrl,
                decoration: const InputDecoration(
                  labelText: 'Dietary preferences (optional)',
                ),
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () async {
                  final file = await ImagePicker().pickImage(
                    source: ImageSource.gallery,
                  );
                  if (file != null) setState(() => _pickedImage = file);
                },
                icon: const Icon(Icons.photo_library_outlined),
                label: Text(
                  _pickedImage != null
                      ? 'Selected: ${_pickedImage!.name}'
                      : 'Choose Pet Photo',
                ),
              ),
              const SizedBox(height: 14),
              FilledButton(
                onPressed: _saving ? null : _save,
                child: Text(_saving ? 'Saving...' : 'Save Pet'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class AiRecommendationsScreen extends StatefulWidget {
  const AiRecommendationsScreen({super.key, required this.cart});
  final CartController cart;

  @override
  State<AiRecommendationsScreen> createState() =>
      _AiRecommendationsScreenState();
}

class _AiRecommendationsScreenState extends State<AiRecommendationsScreen> {
  List<Pet> _pets = [];
  List<AiRecommendationRecord> _history = [];
  String? _selectedPetId;
  bool _loading = true;
  bool _generating = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        ApiService.instance.fetchMyPets(),
        ApiService.instance.fetchMyRecommendations(),
      ]);
      if (!mounted) return;
      final pets = results[0] as List<Pet>;
      setState(() {
        _pets = pets;
        _history = results[1] as List<AiRecommendationRecord>;
        _selectedPetId = pets.any((p) => p.id == _selectedPetId)
            ? _selectedPetId
            : (pets.isNotEmpty ? pets.first.id : null);
      });
    } catch (e) {
      if (mounted) setState(() => _error = friendlyError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _generate() async {
    final petId = _selectedPetId;
    if (petId == null) return;
    setState(() {
      _generating = true;
      _error = null;
    });
    try {
      await ApiService.instance.generateRecommendation(petId);
      await _load();
      if (mounted) showToast(context, 'Matches saved to your history.');
    } catch (e) {
      if (mounted) setState(() => _error = friendlyError(e));
    } finally {
      if (mounted) setState(() => _generating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (_error != null) ...[
          NoticeBanner(_error!, isError: true),
          const SizedBox(height: 12),
        ],
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: _selectedPetId,
                  decoration: const InputDecoration(labelText: 'Select pet'),
                  items: _pets
                      .map(
                        (p) => DropdownMenuItem(
                          value: p.id,
                          child: Text('${p.name} (${p.species})'),
                        ),
                      )
                      .toList(),
                  onChanged: _pets.isEmpty
                      ? null
                      : (v) => setState(() => _selectedPetId = v),
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: _selectedPetId == null || _generating
                      ? null
                      : _generate,
                  icon: const Icon(Icons.auto_awesome),
                  label: Text(
                    _generating ? 'Generating...' : 'Generate Recommendations',
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Informational only — not veterinary diagnosis or prescriptions.',
                  style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        const Text(
          'History',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 8),
        if (_history.isEmpty)
          const EmptyMessage(
            title: 'No recommendations yet',
            subtitle: 'Select a pet and generate allergy-checked suggestions.',
          )
        else
          ..._history.map(
            (rec) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        rec.petName ?? 'Pet',
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      if (rec.summary.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(rec.summary, style: const TextStyle(fontSize: 13)),
                      ],
                      const SizedBox(height: 8),
                      ...rec.items.map(
                        (item) => Container(
                          margin: const EdgeInsets.only(top: 8),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: item.hasAllergyConflict
                                  ? const Color(0xFFFCA5A5)
                                  : const Color(0xFFE2E8F0),
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      item.name,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                  Text(formatPrice(item.price)),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(
                                item.reason,
                                style: const TextStyle(fontSize: 12),
                              ),
                              for (final w in item.allergyWarnings) ...[
                                const SizedBox(height: 4),
                                Text(
                                  w,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Color(0xFFB91C1C),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                              const SizedBox(height: 6),
                              Align(
                                alignment: Alignment.centerRight,
                                child: TextButton(
                                  onPressed:
                                      item.hasAllergyConflict ||
                                          item.stockQuantity <= 0
                                      ? null
                                      : () {
                                          final added = widget.cart.addProduct(
                                            Product(
                                              id: item.productId,
                                              vendorId: '',
                                              categoryId: '',
                                              name: item.name,
                                              description: '',
                                              ingredients: item.ingredients,
                                              nutritionalInformation: '',
                                              price: item.price,
                                              stockQuantity: item.stockQuantity,
                                              imageUrl: item.imageUrl,
                                              approvalStatus: 'approved',
                                            ),
                                          );
                                          showToast(
                                            context,
                                            added
                                                ? 'Added "${item.name}" to cart.'
                                                : 'Cannot add more of this item.',
                                          );
                                        },
                                  child: Text(
                                    item.hasAllergyConflict
                                        ? 'Blocked (Allergy)'
                                        : 'Add to Cart',
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class CartScreen extends StatefulWidget {
  const CartScreen({
    super.key,
    required this.cart,
    required this.onOrderPlaced,
  });

  final CartController cart;
  final VoidCallback onOrderPlaced;

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final _addressCtrl = TextEditingController();

  @override
  void dispose() {
    _addressCtrl.dispose();
    super.dispose();
  }

  Future<void> _checkout() async {
    if (_addressCtrl.text.trim().isEmpty) {
      showToast(context, 'Enter a delivery address.', isError: true);
      return;
    }
    final address = _addressCtrl.text.trim();
    try {
      final placed = await widget.cart.checkout((items) async {
        await ApiService.instance.placeOrderCod(
          deliveryAddress: address,
          items: items,
        );
      });
      if (!mounted || !placed) return;
      showToast(context, 'Demo order saved. No delivery or payment.');
      widget.onOrderPlaced();
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.cart,
      builder: (context, _) {
        if (widget.cart.items.isEmpty) {
          return const EmptyMessage(
            title: 'Your cart is empty',
            subtitle: 'Add approved products from the Shop tab.',
          );
        }
        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            ...widget.cart.items.map(
              (item) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: ListTile(
                    title: Text(item.name),
                    subtitle: Text(formatPrice(item.price)),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: item.quantity == 1
                              ? 'Remove'
                              : 'Decrease quantity',
                          icon: Icon(
                            item.quantity == 1
                                ? Icons.delete_outline
                                : Icons.remove_circle_outline,
                          ),
                          onPressed: widget.cart.placing
                              ? null
                              : () => widget.cart.updateQuantity(
                                  item.productId,
                                  item.quantity - 1,
                                ),
                        ),
                        Text('${item.quantity}'),
                        IconButton(
                          tooltip: 'Increase quantity',
                          icon: const Icon(Icons.add_circle_outline),
                          onPressed:
                              widget.cart.placing ||
                                  item.quantity >= item.stockQuantity
                              ? null
                              : () => widget.cart.updateQuantity(
                                  item.productId,
                                  item.quantity + 1,
                                ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Total (COD)',
                          style: TextStyle(fontWeight: FontWeight.w600),
                        ),
                        Text(
                          formatPrice(widget.cart.totalAmount),
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _addressCtrl,
                      enabled: !widget.cart.placing,
                      maxLines: 2,
                      decoration: const InputDecoration(
                        labelText: 'Delivery address',
                      ),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: widget.cart.placing ? null : _checkout,
                      child: Text(
                        widget.cart.placing
                            ? 'Placing order...'
                            : 'Place demo order (COD)',
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class OwnerOrdersScreen extends StatefulWidget {
  const OwnerOrdersScreen({super.key});

  @override
  State<OwnerOrdersScreen> createState() => _OwnerOrdersScreenState();
}

class _OwnerOrdersScreenState extends State<OwnerOrdersScreen> {
  List<OrderRecord> _orders = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await ApiService.instance.fetchMyOrders();
      if (mounted) setState(() => _orders = list);
    } catch (e) {
      if (mounted) setState(() => _error = friendlyError(e));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
          ? Padding(
              padding: const EdgeInsets.all(16),
              child: NoticeBanner(_error!, isError: true),
            )
          : _orders.isEmpty
          ? const EmptyMessage(
              title: 'No orders yet',
              subtitle: 'Placed COD orders will appear here.',
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _orders.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final o = _orders[index];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Order #${o.id.substring(0, 8)}',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            StatusChip(o.orderStatus),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '${formatPrice(o.totalAmount)} · ${o.paymentMethod}',
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        Text(
                          o.deliveryAddress,
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF64748B),
                          ),
                        ),
                        const Divider(height: 18),
                        ...o.items.map(
                          (i) => Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  '${i.productName ?? "Item"} × ${i.quantity}',
                                ),
                                Text(formatPrice(i.subtotal)),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }
}

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({
    super.key,
    required this.profile,
    required this.onUpdated,
  });

  final UserProfile profile;
  final VoidCallback onUpdated;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _phoneCtrl;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.profile.fullName);
    _phoneCtrl = TextEditingController(text: widget.profile.phone ?? '');
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_nameCtrl.text.trim().isEmpty) {
      showToast(context, 'Enter your name.', isError: true);
      return;
    }
    setState(() => _saving = true);
    try {
      await ApiService.instance.updateMyProfile(
        fullName: _nameCtrl.text,
        phone: _phoneCtrl.text,
      );
      if (!mounted) return;
      widget.onUpdated();
      if (mounted) showToast(context, 'Profile updated.');
    } catch (e) {
      if (mounted) showToast(context, friendlyError(e), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Email: ${widget.profile.email}'),
                  const SizedBox(height: 6),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: StatusChip(widget.profile.role),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _nameCtrl,
                    decoration: const InputDecoration(labelText: 'Full name'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _phoneCtrl,
                    decoration: const InputDecoration(labelText: 'Phone'),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _saving ? null : _save,
                    child: Text(_saving ? 'Saving...' : 'Save Profile'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
