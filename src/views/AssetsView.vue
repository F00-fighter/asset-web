<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()

const assets = ref([])
const meta = ref({ current_page: 1, last_page: 1, total: 0 })
const loading = ref(false)
const error = ref('')
const success = ref('')
const savingId = ref(null)

// Admin create form
const creating = ref(false)
const newAsset = reactive({
  asset_tag: '',
  name: '',
  category: 'laptop',
  status: 'available',
})

// Employee loan modal
const selectedAsset = ref(null)
const requesting = ref(false)
const modalError = ref('')
const utcToday = () => new Date().toISOString().slice(0, 10)
const loanForm = reactive({
  start_date: utcToday(),
  end_date: utcToday(),
  purpose: '',
})

function statusBadge(status) {
  return {
    available: 'bg-success',
    maintenance: 'bg-warning text-dark',
    retired: 'bg-secondary',
  }[status] || 'bg-secondary'
}

async function loadAssets(page = 1) {
  loading.value = true
  error.value = ''
  try {
    const res = await api(`/assets?page=${page}`)
    assets.value = res.data
    meta.value = {
      current_page: res.current_page,
      last_page: res.last_page,
      total: res.total,
    }
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function createAsset() {
  creating.value = true
  error.value = ''
  success.value = ''
  try {
    await api('/assets', {
      method: 'POST',
      body: { ...newAsset },
    })
    newAsset.asset_tag = ''
    newAsset.name = ''
    newAsset.category = 'laptop'
    newAsset.status = 'available'
    success.value = 'Asset added.'
    await loadAssets(1)
  } catch (err) {
    error.value = err.message
  } finally {
    creating.value = false
  }
}

async function updateStatus(asset, nextStatus) {
  savingId.value = asset.id
  error.value = ''
  success.value = ''
  try {
    const updated = await api(`/assets/${asset.id}`, {
      method: 'PATCH',
      body: { status: nextStatus },
    })
    asset.status = updated.status
    success.value = `${updated.asset_tag} set to ${updated.status}.`
  } catch (err) {
    error.value = err.message
    await loadAssets(meta.value.current_page)
  } finally {
    savingId.value = null
  }
}

function openLoanModal(asset) {
  selectedAsset.value = asset
  modalError.value = ''
  loanForm.start_date = utcToday()
  loanForm.end_date = utcToday()
  loanForm.purpose = ''
}

function closeLoanModal() {
  selectedAsset.value = null
  modalError.value = ''
}

async function submitLoan() {
  if (!selectedAsset.value) return
  requesting.value = true
  modalError.value = ''
  success.value = ''
  try {
    await api('/loans', {
      method: 'POST',
      body: {
        asset_id: selectedAsset.value.id,
        start_date: loanForm.start_date,
        end_date: loanForm.end_date,
        purpose: loanForm.purpose.trim(),
      },
    })
    const tag = selectedAsset.value.asset_tag
    closeLoanModal()
    success.value = `Loan request submitted for ${tag}. Check the Loans tab for status.`
  } catch (err) {
    modalError.value = err.message
  } finally {
    requesting.value = false
  }
}

onMounted(() => loadAssets(1))
</script>

<template>
  <div class="d-flex justify-content-between align-items-center mb-3">
    <h1 class="h4 mb-0">Assets</h1>
    <span class="text-muted small">{{ meta.total }} total</span>
  </div>

  <div v-if="error" class="alert alert-danger alert-dismissible fade show py-2 small" role="alert">
    {{ error }}
    <button type="button" class="btn-close py-2" @click="error = ''"></button>
  </div>
  <div v-if="success" class="alert alert-success alert-dismissible fade show py-2 small" role="alert">
    {{ success }}
    <button type="button" class="btn-close py-2" @click="success = ''"></button>
  </div>

  <!-- Admin: Add Asset -->
  <div v-if="auth.isAdmin" class="card shadow-sm border-0 mb-4">
    <div class="card-body">
      <h2 class="h6 fw-semibold mb-3">Add New Asset</h2>
      <form class="row g-2 align-items-end" @submit.prevent="createAsset">
        <div class="col-6 col-md-2">
          <label class="form-label small mb-1">Asset Tag</label>
          <input v-model="newAsset.asset_tag" class="form-control form-control-sm" placeholder="LPT-004" required />
        </div>
        <div class="col-6 col-md-4">
          <label class="form-label small mb-1">Name</label>
          <input v-model="newAsset.name" class="form-control form-control-sm" placeholder="Dell XPS 13" required />
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small mb-1">Category</label>
          <input v-model="newAsset.category" class="form-control form-control-sm" placeholder="laptop" required />
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small mb-1">Status</label>
          <select v-model="newAsset.status" class="form-select form-select-sm">
            <option value="available">available</option>
            <option value="maintenance">maintenance</option>
            <option value="retired">retired</option>
          </select>
        </div>
        <div class="col-12 col-md-2">
          <button type="submit" class="btn btn-dark btn-sm w-100" :disabled="creating">
            {{ creating ? 'Saving...' : 'Add Asset' }}
          </button>
        </div>
      </form>
    </div>
  </div>

  <!-- Assets Table -->
  <div class="card shadow-sm border-0">
    <div class="table-responsive">
      <table class="table table-hover align-middle mb-0">
        <thead class="table-light">
          <tr>
            <th>Tag</th>
            <th>Name</th>
            <th>Category</th>
            <th>Status</th>
            <th class="text-end">Action</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="5" class="text-center text-muted py-4">Loading assets...</td>
          </tr>
          <tr v-else-if="!assets.length">
            <td colspan="5" class="text-center text-muted py-4">No assets found.</td>
          </tr>
          <tr v-for="asset in assets" :key="asset.id">
            <td class="font-monospace small fw-semibold">{{ asset.asset_tag }}</td>
            <td>{{ asset.name }}</td>
            <td class="text-capitalize">{{ asset.category }}</td>
            <td>
              <span class="badge text-capitalize" :class="statusBadge(asset.status)">
                {{ asset.status }}
              </span>
            </td>
            <td class="text-end">
              <template v-if="auth.isAdmin">
                <select
                  class="form-select form-select-sm d-inline-block w-auto"
                  :value="asset.status"
                  :disabled="savingId === asset.id"
                  @change="updateStatus(asset, $event.target.value)"
                >
                  <option value="available">available</option>
                  <option value="maintenance">maintenance</option>
                  <option value="retired">retired</option>
                </select>
              </template>
              <template v-else>
                <button
                  class="btn btn-sm"
                  :class="asset.status === 'available' ? 'btn-primary' : 'btn-outline-secondary'"
                  :disabled="asset.status !== 'available'"
                  @click="openLoanModal(asset)"
                >
                  {{ asset.status === 'available' ? 'Request Loan' : 'Unavailable' }}
                </button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="meta.last_page > 1" class="card-footer bg-white d-flex justify-content-between align-items-center">
      <button
        class="btn btn-outline-secondary btn-sm"
        :disabled="meta.current_page <= 1"
        @click="loadAssets(meta.current_page - 1)"
      >
        Previous
      </button>
      <span class="small text-muted">Page {{ meta.current_page }} of {{ meta.last_page }}</span>
      <button
        class="btn btn-outline-secondary btn-sm"
        :disabled="meta.current_page >= meta.last_page"
        @click="loadAssets(meta.current_page + 1)"
      >
        Next
      </button>
    </div>
  </div>

  <!-- Employee: Request Loan Modal -->
  <div v-if="selectedAsset" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.45)">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <form @submit.prevent="submitLoan">
          <div class="modal-header">
            <h5 class="modal-title h6 mb-0">
              Request Loan — {{ selectedAsset.asset_tag }} ({{ selectedAsset.name }})
            </h5>
            <button type="button" class="btn-close" @click="closeLoanModal"></button>
          </div>
          <div class="modal-body">
            <div v-if="modalError" class="alert alert-danger py-2 small">{{ modalError }}</div>

            <div class="row g-2 mb-3">
              <div class="col-6">
                <label class="form-label small">Start Date</label>
                <input v-model="loanForm.start_date" type="date" class="form-control" required />
              </div>
              <div class="col-6">
                <label class="form-label small">End Date</label>
                <input v-model="loanForm.end_date" type="date" class="form-control" required />
              </div>
            </div>

            <div class="mb-2">
              <label class="form-label small">Purpose</label>
              <input
                v-model="loanForm.purpose"
                type="text"
                class="form-control"
                maxlength="255"
                placeholder="Client presentation, fieldwork, etc."
                required
              />
            </div>
            <div class="form-text">Dates are validated against UTC server time.</div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary btn-sm" @click="closeLoanModal">Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm" :disabled="requesting">
              {{ requesting ? 'Submitting...' : 'Submit Request' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>