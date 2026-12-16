<!-- 画布列表页 -->
<template>
  <div class="pages-page app-light-scope">
    <header class="pages-topbar">
      <div class="pages-topbar-inner">
        <span class="pages-logo">VibePage</span>
        <div class="pages-topbar-right">
          <span class="pages-user">{{ authStore.userInfo?.nickname || authStore.userInfo?.username }}</span>
          <span class="pages-logout" @click="handleLogout">退出登录</span>
        </div>
      </div>
    </header>

    <main class="pages-main">
      <div class="pages-main-head">
        <h2 class="pages-heading">
          我的画布
          <span v-if="pages.length" class="pages-count">{{ pages.length }}</span>
        </h2>
      </div>

      <a-spin :spinning="isLoading && !pages.length" :delay="200">
        <div class="pages-grid">
          <CanvasCreateCard
            :importing="isImportingHtml"
            @create="openCreateModal"
            @drop-files="handleDropFiles"></CanvasCreateCard>
          <PageCard
            v-for="page in pages"
            :key="page.id"
            :page="page"
            @open="openPage"
            @rename="openRenameModal"
            @delete="handleDelete" />
        </div>
      </a-spin>
    </main>

    <me-modal
      v-model:open="isModalOpen"
      modal-class-name="app-light-modal"
      :title="modalTitle"
      :confirm-loading="isModalSubmitting"
      @confirm="handleModalSubmit">
      <me-input v-model="modalInput" placeholder="请输入画布标题" :maxlength="100" />
    </me-modal>

    <me-modal
      v-model:open="isDeleteModalOpen"
      modal-class-name="app-light-modal"
      confirm-text="删除"
      confirm-type="danger"
      :confirm-loading="isDeleting"
      @confirm="confirmDelete">
      <template #title>
        <span class="me-modal__title">
          <WarningFilled class="pages-delete-icon" />
          删除画布
        </span>
      </template>
      确认删除「{{ deletingPage?.title }}」？删除后不可恢复。
    </me-modal>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { message } from 'ant-design-vue';
import { WarningFilled } from '@ant-design/icons-vue';
import { MeInput, MeModal } from '@zyf_dsb/me-ui';
import { createPageApi, deletePageApi, listPagesApi, renamePageApi } from '@/api/page';
import { createEmptyCanvasData } from '@/store/modules/canvas';
import { createCanvasDataFromHtml, isHtmlFileName, resolveCanvasTitleFromFileName } from '@/utils/canvas/html-import';
import type { PageListItem } from '@/api/model/page';
import { useAuthStore } from '@/store/modules/auth';
import CanvasCreateCard from '@/views/list/components/CanvasCreateCard.vue';
import PageCard from '@/views/list/components/PageCard.vue';

defineOptions({ name: 'PagesPage' });

const router = useRouter();
const authStore = useAuthStore();

/** 画布列表 */
const pages = ref<PageListItem[]>([]);
/** 列表加载中 */
const isLoading = ref(false);

/** 标题弹窗是否打开 */
const isModalOpen = ref(false);
/** 弹窗标题 */
const modalTitle = ref('新建画布');
/** 弹窗输入值 */
const modalInput = ref('');
/** 弹窗提交中 */
const isModalSubmitting = ref(false);
/** 重命名目标页面 ID，为 null 表示当前是新建模式 */
const editingPageId = ref<number | null>(null);
/** HTML 文件导入中 */
const isImportingHtml = ref(false);

/** 拉取画布列表 */
async function fetchPages() {
  isLoading.value = true;
  try {
    pages.value = await listPagesApi();
  } finally {
    isLoading.value = false;
  }
}

/** 打开画布编辑页 */
function openPage(id: number) {
  router.push(`/canvas/${id}`);
}

/** 打开新建弹窗 */
function openCreateModal() {
  editingPageId.value = null;
  modalTitle.value = '新建画布';
  modalInput.value = '';
  isModalOpen.value = true;
}

/** 处理拖拽文件，筛选并导入单个 HTML 文件 */
async function handleDropFiles(files: File[]) {
  if (isImportingHtml.value) return;
  const htmlFiles = files.filter((file) => isHtmlFileName(file.name));
  if (!htmlFiles.length) {
    message.warning('请拖拽 HTML 文件');
    return;
  }
  if (htmlFiles.length > 1) {
    message.warning('一次仅支持导入一个 HTML 文件');
    return;
  }

  const file = htmlFiles[0];
  isImportingHtml.value = true;
  try {
    let content = '';
    try {
      const html = await file.text();
      content = JSON.stringify(createCanvasDataFromHtml(html));
    } catch (error) {
      console.error('[VibePage] HTML 文件解析失败:', error);
      message.error('HTML 文件解析失败，请检查文件内容');
      return;
    }

    const page = await createPageApi({
      title: resolveCanvasTitleFromFileName(file.name),
      content,
    });
    message.success('已根据 HTML 文件创建画布');
    router.push(`/canvas/${page.id}`);
  } finally {
    isImportingHtml.value = false;
  }
}

/** 打开重命名弹窗 */
function openRenameModal(page: PageListItem) {
  editingPageId.value = page.id;
  modalTitle.value = '重命名画布';
  modalInput.value = page.title;
  isModalOpen.value = true;
}

/** 弹窗提交：新建或重命名 */
async function handleModalSubmit() {
  const title = modalInput.value.trim();
  if (!title) {
    message.warning('请输入画布标题');
    return;
  }
  isModalSubmitting.value = true;
  try {
    if (editingPageId.value === null) {
      const page = await createPageApi({ title, content: JSON.stringify(createEmptyCanvasData()) });
      isModalOpen.value = false;
      router.push(`/canvas/${page.id}`);
    } else {
      await renamePageApi({ id: editingPageId.value, title });
      isModalOpen.value = false;
      message.success('已重命名');
      await fetchPages();
    }
  } finally {
    isModalSubmitting.value = false;
  }
}

/** 删除确认弹窗是否打开 */
const isDeleteModalOpen = ref(false);
/** 待删除的画布 */
const deletingPage = ref<PageListItem | null>(null);
/** 删除提交中 */
const isDeleting = ref(false);

/** 打开删除确认弹窗 */
function handleDelete(page: PageListItem) {
  deletingPage.value = page;
  isDeleteModalOpen.value = true;
}

/** 确认删除画布 */
async function confirmDelete() {
  if (!deletingPage.value) return;
  isDeleting.value = true;
  try {
    await deletePageApi({ id: deletingPage.value.id });
    isDeleteModalOpen.value = false;
    message.success('已删除');
    await fetchPages();
  } finally {
    isDeleting.value = false;
  }
}

/** 退出登录 */
async function handleLogout() {
  await authStore.logout();
  router.push('/login');
}

onMounted(fetchPages);
</script>

<style lang="less" scoped>
.pages {
  &-page {
    min-height: 100vh;
    background-color: #fafafa;
    /* 极淡的点阵纹理 */
    background-image: radial-gradient(rgba(0, 0, 0, 0.055) 1px, transparent 1px);
    background-size: 24px 24px;
  }

  &-topbar {
    position: sticky;
    top: 0;
    z-index: 10;
    height: 57px;
    background: #fff;
    border-bottom: 1px solid #eaeaea;
  }

  &-topbar-inner {
    max-width: 1080px;
    height: 100%;
    margin: 0 auto;
    padding: 0 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &-logo {
    display: inline-block;
    font-size: 15px;
    font-weight: 700;
    color: #18181b;
    letter-spacing: -0.02em;
  }

  &-topbar-right {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  &-user {
    font-size: 13px;
    color: #52525b;
  }

  &-logout {
    font-size: 13px;
    color: #a1a1aa;
    cursor: pointer;
    transition: color 0.15s ease;

    &::before {
      content: '';
      display: inline-block;
      width: 1px;
      height: 12px;
      margin-right: 12px;
      background: #e4e4e7;
      vertical-align: -1px;
    }

    &:hover {
      color: #18181b;
    }
  }

  &-main {
    max-width: 1080px;
    margin: 0 auto;
    padding: 32px 24px 64px;
  }

  &-main-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24px;
  }


  &-heading {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 18px;
    font-weight: 600;
    color: #18181b;
    letter-spacing: -0.01em;
  }


  &-count {
    padding: 1px 8px;
    font-size: 12px;
    font-weight: 500;
    line-height: 18px;
    color: #71717a;
    background: #f4f4f5;
    border: 1px solid #e4e4e7;
    border-radius: 999px;
  }

  &-delete-icon {
    margin-right: 8px;
    font-size: 18px;
    color: var(--app-color-warning);
    vertical-align: -3px;
  }

  &-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
    gap: 20px;
  }

}
</style>


