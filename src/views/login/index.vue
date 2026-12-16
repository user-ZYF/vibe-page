<!-- 登录/注册页 -->
<template>
  <div class="login-page app-light-scope">
    <div class="login-card">
      <div class="login-brand">
        <span class="login-brand-mark">V</span>
        <h1 class="login-title">VibePage</h1>
        <p class="login-subtitle">可视化页面搭建平台</p>
      </div>
      <div class="login-tabs">
        <span
          class="login-tab"
          :class="{ 'is-active': mode === AuthModeEnum.LOGIN }"
          @click="mode = AuthModeEnum.LOGIN">
          账号登录
        </span>
        <span
          class="login-tab"
          :class="{ 'is-active': mode === AuthModeEnum.REGISTER }"
          @click="mode = AuthModeEnum.REGISTER">
          注册账号
        </span>
      </div>
      <me-form
        ref="formRef"
        size="large"
        :data="form"
        :rules="rules"
        @submit="handleSubmit">
        <me-form-item label="用户名" prop-path="username">
          <me-input v-model="form.username" placeholder="请输入用户名" clearable />
        </me-form-item>
        <me-form-item label="密码" prop-path="password">
          <me-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            show-password />
        </me-form-item>
        <me-form-item v-if="isRegister" label="昵称" prop-path="nickname">
          <me-input v-model="form.nickname" placeholder="选填" clearable />
        </me-form-item>
        <me-form-item>
          <me-button type="primary" native-type="submit" :loading="isSubmitting" class="login-submit">
            {{ isRegister ? '注册' : '登录' }}
          </me-button>
        </me-form-item>
      </me-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { message } from 'ant-design-vue';
import { MeButton, MeForm, MeFormItem, MeInput } from '@zyf_dsb/me-ui';
import type { FormRules } from '@zyf_dsb/me-ui/form';
import { useAuthStore } from '@/store/modules/auth';
import { AuthModeEnum } from '@/constants/auth';

defineOptions({ name: 'LoginPage' });

/** MeForm 暴露的方法 */
interface LoginFormInstance {
  /** 校验整个表单 */
  validate: () => Promise<boolean>;
  /** 重置字段并移除校验结果 */
  resetFormItems: (propPaths?: string | string[]) => void;
  /** 清除指定字段的校验信息 */
  clearValidate: (propPaths?: string | string[]) => void;
}

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();

/** 当前模式：登录 / 注册 */
const mode = ref<AuthModeEnum>(AuthModeEnum.LOGIN);
/** 是否为注册模式 */
const isRegister = computed(() => mode.value === AuthModeEnum.REGISTER);
/** 表单实例 */
const formRef = ref<LoginFormInstance>();
/** 表单数据 */
const form = ref({
  /** 用户名 */
  username: '',
  /** 密码 */
  password: '',
  /** 昵称 */
  nickname: '',
});
/** 提交中标记，用于按钮 loading 防重复点击 */
const isSubmitting = ref(false);

/** 表单校验规则 */
const rules: FormRules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 3, max: 50, message: '长度需在 3-50 之间', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 64, message: '长度需在 6-64 之间', trigger: 'blur' },
  ],
};

/** 切换模式时重置表单 */
watch(mode, () => {
  formRef.value?.resetFormItems();
  formRef.value?.clearValidate();
});

/** 提交表单（MeForm 校验通过后触发） */
async function handleSubmit() {
  isSubmitting.value = true;
  try {
    if (isRegister.value) {
      await authStore.registerUser({
        username: form.value.username,
        password: form.value.password,
        nickname: form.value.nickname || undefined,
      });
      message.success('注册成功，请登录');
      mode.value = AuthModeEnum.LOGIN;
    } else {
      await authStore.login({
        username: form.value.username,
        password: form.value.password,
      });
      message.success('登录成功');
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/';
      router.push(redirect);
    }
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<style lang="less" scoped>
.login {
  &-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background-color: #fafafa;
    /* 极淡的点阵纹理 */
    background-image: radial-gradient(rgba(0, 0, 0, 0.055) 1px, transparent 1px);
    background-size: 24px 24px;
  }

  &-card {
    width: 400px;
    max-width: 100%;
    padding: 40px;
    border-radius: 12px;
    background: #fff;
    border: 1px solid #eaeaea;
    box-shadow:
      0 1px 2px rgba(0, 0, 0, 0.03),
      0 8px 24px -8px rgba(0, 0, 0, 0.06),
      0 24px 48px -16px rgba(0, 0, 0, 0.06);
  }

  &-brand {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-bottom: 28px;
  }

  &-brand-mark {
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 16px;
    border-radius: 10px;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: #fafafa;
    background: #18181b;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.12),
      0 1px 2px rgba(0, 0, 0, 0.15);
  }

  &-title {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: #18181b;
    letter-spacing: -0.02em;
  }

  &-subtitle {
    margin: 4px 0 0;
    font-size: 13px;
    color: #a1a1aa;
    letter-spacing: 0.01em;
  }

  &-tabs {
    display: flex;
    gap: 4px;
    margin-bottom: 28px;
    padding: 3px;
    border-radius: 8px;
    background: #f4f4f5;
  }

  &-tab {
    flex: 1;
    padding: 7px 0;
    font-size: 13px;
    color: #71717a;
    text-align: center;
    border-radius: 6px;
    cursor: pointer;
    transition: color 0.15s ease, background-color 0.15s ease;

    &:hover {
      color: #18181b;
    }

    &.is-active {
      color: #18181b;
      font-weight: 500;
      background: #fff;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
    }
  }

  &-submit {
    width: 100%;
    margin-top: 8px;
  }

  /* 哑光黑按钮：内嵌顶部高光营造质感 */
  :deep(.me-button--primary) {
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.1),
      0 1px 2px rgba(0, 0, 0, 0.15);
  }
}
</style>
