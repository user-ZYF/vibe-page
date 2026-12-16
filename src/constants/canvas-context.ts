import type { InjectionKey, Ref } from 'vue';
/** 隐藏的元素id列表 */
export const HIDDEN_KEYS: InjectionKey<Ref<string[]>> = Symbol('hiddenKeys');

/** 切换元素显示/隐藏 */
export const TOGGLE_SHOW_KEY: InjectionKey<(id: string) => void> = Symbol('toggleShow');

/** 是否处于预览模式 */
export const IS_PREVIEW_KEY: InjectionKey<Readonly<Ref<boolean>>> = Symbol('isPreview');
