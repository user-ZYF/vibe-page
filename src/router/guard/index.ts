import NProgress from 'nprogress';
import 'nprogress/nprogress.css';
import type { Router } from 'vue-router';
import { useAuthStore } from '@/store/modules/auth';

/** 注册导航进度和登录校验 */
export function setupRouterGuard(router: Router) {
  NProgress.configure({ showSpinner: false });
  router.beforeEach((to) => {
    NProgress.start();
    const authStore = useAuthStore();
    /** 需要登录的页面未登录时跳转登录页 */
    if (to.meta.requiresAuth && !authStore.isLoggedIn) {
      return { path: '/login', query: { redirect: to.fullPath } };
    }
    /** 已登录用户访问登录页时回首页 */
    if (to.path === '/login' && authStore.isLoggedIn) {
      return '/';
    }
  });

  router.afterEach(() => {
    NProgress.done();
  });
}
