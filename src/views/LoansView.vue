<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()

const loans = ref([])
const meta = ref({ current_page: 1, last_page: 1, total: 0 })
const loading = ref(false)
const busyId = ref(null)
const error = ref('')
const success = ref('')

// Admin reject modal
const rejectingLoan = ref(null)
const rejectReason = ref('')
const rejectError = ref('')

function formatDate(val) {
  return val ? String(val).slice(0, 10) : '-'
}

function statusBadge(status) {
  return {
    pending: 'bg-warning text-dark',
    approved: 'bg-primary',
    rejected: 'bg-danger',
    cancelled: 'bg-secondary',
    returned: 'bg-success',
  }[status] || 'bg-secondary'
}

async function loadLoans(page = 1) {
  loading.value = true
  error.value = ''
  try {
    const res = await api(`/loans?page=${page}`)
    loans.value = res.data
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

async function transition(loan, action, extra = {}) {
  busyId.value = loan.id
  error.value = ''
  success.value = ''
  try {
    const updated = await api(`/loans/${loan.id}`, {
      method: 'PATCH',
      body: { action, ...extra },
    })
    const idx = loans.value.findIndex((item) => item.id === loan.id)
    if (idx !== -1) loans.value[idx] = updated
    success.value = `Loan #${updated.id} marked ${updated.status}.`
    return true
  } catch (err) {
    if (action === 'reject') {
      rejectError.value = err.message
    } else {
      error.value = err.message
    }
    return false
  } finally {
    busyId.value = null
  }
}

function openRejectModal(loan) {
  rejectingLoan.value = loan
  rejectReason.value = ''
  rejectError.value = ''
}

async function confirmReject() {
  if (!rejectingLoan.value) return
  const ok = await transition(rejectingLoan.value, 'reject', { reason: rejectReason.value.trim() })
  if (ok) {
    rejectingLoan.value = null
    rejectReason.value = ''
  }
}

onMounted(() => loadLoans(1))
</script>

<template>
  <div class="d-flex justify-content-between align-items-center mb-3">
    <h1 class="h4 mb-0">{{ auth.isAdmin ? 'All Loans' : 'My Loans' }}</h1>
    <button class="btn btn-outline-secondary btn-sm" :disabled="loading" @click="loadLoans(meta.current_page)">
      Refresh
    </button>
  </div>

  <div v-if="error" class="alert alert-danger alert-dismissible fade show py-2 small" role="alert">
    {{ error }}
    <button type="button" class="btn-close py-2" @click="error = ''"></button>
  </div>
  <div v-if="success" class="alert alert-success alert-dismissible fade show py-2 small" role="alert">
    {{ success }}
    <button type="button" class="btn-close py-2" @click="success = ''"></button>
  </div>

  <div class="card shadow-sm border-0">
    <div class="table-responsive">
      <table class="table table-hover align-middle mb-0">
        <thead class="table-light">
          <tr>
            <th>#</th>
            <th>Asset</th>
            <th v-if="auth.isAdmin">Borrower</th>
            <th>Dates</th>
            <th>Purpose</th>
            <th>Status</th>
            <th class="text-end">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td :colspan="auth.isAdmin ? 7 : 6" class="text-center text-muted py-4">Loading loans...</td>
          </tr>
          <tr v-else-if="!loans.length">
            <td :colspan="auth.isAdmin ? 7 : 6" class="text-center text-muted py-4">No loan requests yet.</td>
          </tr>
          <tr v-for="loan in loans" :key="loan.id">
            <td class="text-muted small">{{ loan.id }}</td>
            <td>
              <div class="font-monospace small fw-semibold">{{ loan.asset?.asset_tag }}</div>
              <div class="small text-muted">{{ loan.asset?.name }}</div>
            </td>
            <td v-if="auth.isAdmin">
              <div class="small fw-medium">{{ loan.user?.name }}</div>
              <div class="small text-muted">{{ loan.user?.email }}</div>
            </td>
            <td class="small text-nowrap">
              {{ formatDate(loan.start_date) }} &rarr; {{ formatDate(loan.end_date) }}
            </td>
            <td class="small">{{ loan.purpose }}</td>
            <td>
              <span class="badge text-capitalize" :class="statusBadge(loan.status)">
                {{ loan.status }}
              </span>
              <span v-if="loan.is_overdue" class="badge bg-danger ms-1">Overdue</span>
              <div v-if="loan.rejection_reason" class="small text-danger mt-1">
                Reason: {{ loan.rejection_reason }}
              </div>
            </td>
            <td class="text-end text-nowrap">
              <template v-if="auth.isAdmin">
                <template v-if="loan.status === 'pending'">
                  <button
                    class="btn btn-success btn-sm me-1"
                    :disabled="busyId === loan.id"
                    @click="transition(loan, 'approve')"
                  >
                    Approve
                  </button>
                  <button
                    class="btn btn-outline-danger btn-sm"
                    :disabled="busyId === loan.id"
                    @click="openRejectModal(loan)"
                  >
                    Reject
                  </button>
                </template>
                <button
                  v-else-if="loan.status === 'approved'"
                  class="btn btn-outline-primary btn-sm"
                  :disabled="busyId === loan.id"
                  @click="transition(loan, 'return')"
                >
                  Mark Returned
                </button>
                <span v-else class="text-muted small">—</span>
              </template>
              <template v-else>
                <button
                  v-if="loan.status === 'pending' && loan.user_id === auth.user?.id"
                  class="btn btn-outline-secondary btn-sm"
                  :disabled="busyId === loan.id"
                  @click="transition(loan, 'cancel')"
                >
                  Cancel
                </button>
                <span v-else class="text-muted small">—</span>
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
        @click="loadLoans(meta.current_page - 1)"
      >
        Previous
      </button>
      <span class="small text-muted">Page {{ meta.current_page }} of {{ meta.last_page }}</span>
      <button
        class="btn btn-outline-secondary btn-sm"
        :disabled="meta.current_page >= meta.last_page"
        @click="loadLoans(meta.current_page + 1)"
      >
        Next
      </button>
    </div>
  </div>

  <!-- Admin: Reject Reason Modal -->
  <div v-if="rejectingLoan" class="modal fade show d-block" tabindex="-1" style="background: rgba(0,0,0,0.45)">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <form @submit.prevent="confirmReject">
          <div class="modal-header">
            <h5 class="modal-title h6 mb-0">Reject Loan #{{ rejectingLoan.id }}</h5>
            <button type="button" class="btn-close" @click="rejectingLoan = null"></button>
          </div>
          <div class="modal-body">
            <div v-if="rejectError" class="alert alert-danger py-2 small">{{ rejectError }}</div>
            <label class="form-label small">Rejection Reason</label>
            <input
              v-model="rejectReason"
              type="text"
              class="form-control"
              maxlength="255"
              placeholder="Explain why this request is rejected"
              required
            />
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary btn-sm" @click="rejectingLoan = null">Cancel</button>
            <button type="submit" class="btn btn-danger btn-sm" :disabled="busyId === rejectingLoan.id">
              Confirm Reject
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>