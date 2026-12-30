<script setup>
import { useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'

const auth = useAuthStore()
const router = useRouter()

async function handleLogout() {
  await auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="min-vh-100 bg-light">
    <nav v-if="auth.isAuthenticated" class="navbar navbar-expand navbar-dark bg-dark mb-4">
      <div class="container">
        <RouterLink class="navbar-brand fw-semibold" to="/assets">AssetLoan</RouterLink>
        <div class="navbar-nav me-auto">
          <RouterLink class="nav-link" active-class="active" to="/assets">Assets</RouterLink>
          <RouterLink class="nav-link" active-class="active" to="/loans">Loans</RouterLink>
        </div>
        <div class="d-flex align-items-center gap-3 text-white small">
          <span>
            {{ auth.user?.name }}
            <span class="badge ms-1" :class="auth.isAdmin ? 'bg-warning text-dark' : 'bg-secondary'">
              {{ auth.user?.role }}
            </span>
          </span>
          <button class="btn btn-outline-light btn-sm" @click="handleLogout">Logout</button>
        </div>
      </div>
    </nav>

    <main class="container pb-5">
      <RouterView />
    </main>
  </div>
</template>