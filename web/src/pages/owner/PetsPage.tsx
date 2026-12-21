import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../context/AuthContext'
import { deletePet, fetchMyPets, savePet } from '../../services/api'
import { getErrorMessage, getPetImageSignedUrl, uploadImage } from '../../services/supabase'
import type { Pet, PetGender, Species } from '../../types'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Spinner,
  Textarea,
} from '../../components/UI'

const INITIAL_FORM = {
  name: '',
  species: 'Dog' as Species,
  breed: '',
  age: '1',
  weight: '5',
  gender: 'Male' as PetGender,
  allergies: '',
  dietary_preferences: '',
  image_url: null as string | null,
}

export function PetsPage() {
  const { user } = useAuth()
  const [pets, setPets] = useState<Pet[]>([])
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>()
  const [form, setForm] = useState(INITIAL_FORM)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadPets = async () => {
    if (!user) return
    setLoading(true)
    try {
      const data = await fetchMyPets(user.id)
      setPets(data)
      const urlPairs = await Promise.all(
        data
          .filter((p) => p.image_url)
          .map(async (p) => [p.id, await getPetImageSignedUrl(p.image_url)] as const),
      )
      const map: Record<string, string> = {}
      for (const [id, url] of urlPairs) {
        if (url) map[id] = url
      }
      setSignedUrls(map)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load pets.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadPets()
  }, [user?.id])

  const openAdd = () => {
    setEditingId(undefined)
    setForm(INITIAL_FORM)
    setImageFile(null)
    setError(null)
    setShowForm(true)
  }

  const openEdit = (pet: Pet) => {
    setEditingId(pet.id)
    setForm({
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      age: String(pet.age),
      weight: String(pet.weight),
      gender: pet.gender,
      allergies: pet.allergies,
      dietary_preferences: pet.dietary_preferences ?? '',
      image_url: pet.image_url,
    })
    setImageFile(null)
    setError(null)
    setShowForm(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setError(null)
    setNotice(null)

    if (!form.name.trim()) return setError('Enter your pet’s name.')
    const ageNum = Number(form.age)
    const weightNum = Number(form.weight)
    if (Number.isNaN(ageNum) || ageNum < 0 || ageNum > 40) {
      setError('Age must be between 0 and 40 years.')
      return
    }
    if (Number.isNaN(weightNum) || weightNum <= 0 || weightNum > 150) {
      setError('Weight must be between 0.1 and 150 kg.')
      return
    }

    setSaving(true)
    try {
      let imagePath = form.image_url
      if (imageFile) {
        imagePath = await uploadImage('pet-images', user.id, imageFile)
      }
      await savePet(
        user.id,
        {
          name: form.name,
          species: form.species,
          breed: form.breed,
          age: ageNum,
          weight: weightNum,
          gender: form.gender,
          allergies: form.allergies,
          dietary_preferences: form.dietary_preferences || null,
          image_url: imagePath,
        },
        editingId,
      )
      setShowForm(false)
      setNotice(editingId ? 'Pet updated successfully.' : 'Pet added successfully.')
      await loadPets()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save pet profile.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (pet: Pet) => {
    if (!user || !window.confirm(`Delete pet "${pet.name}"?`)) return
    setError(null)
    try {
      await deletePet(user.id, pet.id)
      setNotice(`Removed "${pet.name}".`)
      await loadPets()
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete pet.'))
    }
  }

  return (
    <div>
      <PageHeader
        title="My Pets"
        subtitle="Only you can view and manage your pet profiles."
        action={
          !showForm && <Button onClick={openAdd}>+ Add Pet</Button>
        }
      />

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}

      {showForm && (
        <Card className="mb-6">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Pet' : 'Add New Pet'}
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Pet name" required>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Bruno"
              />
            </Field>
            <Field label="Species" required>
              <Select
                value={form.species}
                onChange={(e) => setForm({ ...form, species: e.target.value as Species })}
              >
                <option value="Dog">Dog</option>
                <option value="Cat">Cat</option>
              </Select>
            </Field>
            <Field label="Breed">
              <Input
                value={form.breed}
                onChange={(e) => setForm({ ...form, breed: e.target.value })}
                placeholder="Golden Retriever / Persian"
              />
            </Field>
            <Field label="Gender" required>
              <Select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as PetGender })}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Unknown">Unknown</option>
              </Select>
            </Field>
            <Field label="Age (years)" required>
              <Input
                type="number"
                step="0.1"
                min="0"
                max="40"
                required
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
              />
            </Field>
            <Field label="Weight (kg)" required>
              <Input
                type="number"
                step="0.1"
                min="0.1"
                max="150"
                required
                value={form.weight}
                onChange={(e) => setForm({ ...form, weight: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Known allergies (comma-separated)">
                <Input
                  value={form.allergies}
                  onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                  placeholder="e.g., chicken, soy, wheat (leave blank if none)"
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Dietary preferences (optional)">
                <Textarea
                  rows={2}
                  value={form.dietary_preferences}
                  onChange={(e) => setForm({ ...form, dietary_preferences: e.target.value })}
                  placeholder="e.g., grain-free, soft texture, high protein"
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Profile image (JPEG, PNG, or WebP, max 5 MB)">
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                />
              </Field>
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Pet'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <Spinner label="Loading your pets..." />
      ) : pets.length === 0 ? (
        <EmptyState
          title="No pets added yet"
          description="Add your first cat or dog so you can use personalized AI nutrition recommendations."
          action={<Button onClick={openAdd}>+ Add Pet</Button>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pets.map((pet) => (
            <Card key={pet.id} className="flex flex-col overflow-hidden p-0">
              <div className="aspect-[4/3] w-full bg-slate-100">
                {signedUrls[pet.id] ? (
                  <img
                    src={signedUrls[pet.id]}
                    alt={pet.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm font-medium text-slate-400">
                    {pet.species} Photo
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold text-slate-900">{pet.name}</h3>
                  <Badge tone="blue">{pet.species}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {pet.breed || 'Mixed'} · {pet.age} yrs · {pet.weight} kg · {pet.gender}
                </p>
                {pet.allergies && (
                  <p className="mt-2 text-xs text-amber-800">
                    <strong>Allergies:</strong> {pet.allergies}
                  </p>
                )}
                {pet.dietary_preferences && (
                  <p className="mt-1 text-xs text-slate-600">
                    <strong>Preferences:</strong> {pet.dietary_preferences}
                  </p>
                )}
                <div className="mt-auto flex gap-2 pt-4">
                  <Button variant="secondary" className="flex-1 px-3 py-1.5 text-xs" onClick={() => openEdit(pet)}>
                    Edit
                  </Button>
                  <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => handleDelete(pet)}>
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
