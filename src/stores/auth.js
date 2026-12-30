import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../api'

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('auth_user') || 'null')
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem('auth_token'))
  const user = ref(readStoredUser())

  const isAuthenticated = computed(() => Boolean(token.value && user.value))
  const isAdmin = computed(() => user.value?.role === 'admin')

  function setSession(newToken, newUser) {
    token.value = newToken
    user.value = newUser
    localStorage.setItem('auth_token', newToken)
    localStorage.setItem('auth_user', JSON.stringify(newUser))
  }

  function clear() {
    token.value = null
    user.value = null
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
  }

  async function login(email, password) {
    const data = await api('/login', {
      method: 'POST',
      body: { email, password },
      token: '',
      skipUnauthorized: true,
    })
    setSession(data.token, data.user)
    return data.user
  }

  async function logout() {
    try {
      if (token.value) {
        await api('/logout', { method: 'POST', skipUnauthorized: true })
      }
    } finally {
      clear()
    }
  }

  return { token, user, isAuthenticated, isAdmin, login, logout, clear }
})