import type { RouteRecordRaw } from 'vue-router';

/** 页面路由 */
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'List',
    meta: { requiresAuth: true },
    component: () => import('@/views/list/index.vue'),
  },
  {
    path: '/canvas/:id',
    name: 'Canvas',
    meta: { requiresAuth: true },
    component: () => import('@/views/canvas/index.vue'),
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
  },
  {
    path: '/:path(.*)*',
    name: 'NotFound',
    component: () => import('@/views/not-found/index.vue'),
  },
];
