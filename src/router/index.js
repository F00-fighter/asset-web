import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import AssetsView from '../views/AssetsView.vue'
import LoansView from '../views/LoansView.vue'
import LoginView from '../views/LoginView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/assets' },
    { path: '/login', name: 'login', component: LoginView, meta: { guestOnly: true } },
    { path: '/assets', name: 'assets', component: AssetsView, meta: { requiresAuth: true } },
    { path: '/loans', name: 'loans', component: LoansView, meta: { requiresAuth: true } },
    { path: '/:pathMatch(.*)*', redirect: '/assets' },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login' }
  }
  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'assets' }
  }
})

export default router