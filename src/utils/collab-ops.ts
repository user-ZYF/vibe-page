import { cloneDeep, isEqual } from 'lodash'
import type { CanvasStorageData, CanvasElement, CanvasInnerElement, CanvasRootElement, ParsedCssRule, ElementPosition, MergedStyleRule } from '@/types/canvas'
import { isParentElement } from '@/utils/canvas/tag-constraints'
import { findElementInList, findElementInTree, forEachElementInList } from '@/utils/canvas/tree-traversal'
import { StyleRuleTypeEnum } from '@/constants/style'
import type { CollabOp, FilterLocalOpsResult, RebaseLocalOpsResult } from '@/api/model/collab'
import { CollabOpTypeEnum as OpType } from '@/constants/collab'

/** 样式规则定位键 */
function styleRuleKey(type: StyleRuleTypeEnum, selector: string, ruleBlockText = ''): string {
  const isRuleBlock = [StyleRuleTypeEnum.RAW, StyleRuleTypeEnum.AT_RULE].includes(type)
  return isRuleBlock ? `${type}|${ruleBlockText}` : `${type}|${selector}`
}

/** 收集元素信息 */
function collectPositions(
  el: CanvasElement,
  parentId = '',
  map = new Map<string, ElementPosition>()
) {
  // id: 元素+父元素id
  map.set(el.id, { el, parentId })
  if (isParentElement(el)) {
    for (const child of el.children) collectPositions(child, el.id, map)
  }
  return map
}

/** 收集样式规则 */
function collectRules (rules: ParsedCssRule[] = []) {
  const map = new Map<string, MergedStyleRule>()
  for (const rule of rules) {
    const ruleBlockText = rule.ruleBlockText
    const key = styleRuleKey(rule.type, rule.selector, ruleBlockText)
    const entry: MergedStyleRule = map.get(key) ?? {
      type: rule.type,
      selector: rule.selector,
      ruleBlockText,
      merged: {}
    }
    Object.assign(entry.merged, rule.style)
    map.set(key, entry)
  }
  return map
}

/** 获取前驱元素id */
function prevOf(seq: string[], id: string): string | null {
  const index = seq.indexOf(id)
  return index > 0 ? seq[index - 1] : null
}

/** 元素的结构字段 */
const STRUCT_KEYS = new Set(['id', 'type', 'children'])

/** 对比两个对象，得到两者中不同的字段 */
function diffProps<T extends object>(from: T, to: T, exclude?: Set<string>): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(from), ...Object.keys(to)])
  for (const key of keys) {
    if (exclude?.has(key)) continue
    const next = to[key as keyof T]
    const prev = from[key as keyof T]
    if (next === undefined && prev !== undefined) {
      // 被删除的属性以 null 表示，因为 undefined 在序列化时会丢失
      props[key] = null
    } else if (!isEqual(next, prev)) {
      props[key] = next
    }
  }
  return props
}

/** 得到parentd的children */
function resolveChildren(data: CanvasStorageData, parentId: string): CanvasInnerElement[] | null {
  const parent = findElementInTree(data.root, parentId)
  return parent && isParentElement(parent) ? parent.children : null
}

/** 摘除元素 */
function detachElement(data: CanvasStorageData, id: string): CanvasInnerElement | null {
  // 根元素不可摘
  if (id === data.root.id) return null
  const walk = (list: CanvasInnerElement[]): CanvasInnerElement | null => {
    const index = list.findIndex((el) => el.id === id)
    if (index >= 0) return list.splice(index, 1)[0]
    for (const el of list) {
      if (isParentElement(el)) {
        const found = walk(el.children)
        if (found) return found
      }
    }
    return null
  }
  return walk(data.root.children)
}

/** 收集树中所有节点的id */
function collectSubtreeIds(el: CanvasElement, ids = new Set<string>()): Set<string> {
  ids.add(el.id)
  if (isParentElement(el)) forEachElementInList(el.children, (child) => ids.add(child.id))
  return ids
}

/** excludeSentOps 的返回结果 */
export interface ExcludeSentOpsResult {
  /** 剔除已发送操作后的远程操作列表 */
  remoteOps: CollabOp[]
  /** 剔除已在远程生效部分后的本地操作列表 */
  localOps: CollabOp[]
}

/**
 * 剔除已发送操作：从远程操作中移除已被应用的部分，同时从本地操作中剔除已生效的部分
 * @param remoteOps 断线期间的远程操作列表
 * @param sentOps 已发送但未确认的操作列表
 * @param localOps 本地操作列表（可选，传入后同步剔除已生效部分）
 */
export function excludeSentOps(
  remoteOps: CollabOp[],
  sentOps: CollabOp[],
  localOps: CollabOp[] = []
): ExcludeSentOpsResult {
  const sent = [...sentOps]
  // 已发送操作中在 remoteOps 里匹配到的部分，即已被远程应用
  const applied: CollabOp[] = []
  const remainRemoteOps = remoteOps.filter((op) => {
    const index = sent.findIndex((item) => isEqual(item, op))
    if (index < 0) return true
    applied.push(sent.splice(index, 1)[0])
    return false
  })
  return { remoteOps: remainRemoteOps, localOps: subtractAppliedOps(localOps, applied) }
}

/**
 * 从本地操作中剔除已被远程应用的部分
 */
function subtractAppliedOps(
  localOps: CollabOp[],
  appliedOps: CollabOp[]
): CollabOp[] {
  return localOps
    .map((op): CollabOp | null => {
      switch (op.type) {
        case OpType.UPDATE: {
          const props = { ...op.props }
          for (const applied of appliedOps) {
            if (applied.type !== OpType.UPDATE || applied.id !== op.id) continue
            for (const [key, value] of Object.entries(applied.props)) {
              // 字段当前值与已发送值相同，说明远程上已是该值，无需再提交
              if (key in props && isEqual(props[key], value)) delete props[key]
            }
          }
          return Object.keys(props).length ? { ...op, props } : null
        }
        case OpType.STYLE_SET: {
          const style = op.style ? { ...op.style } : undefined
          let bothDeleted = false
          let remoteDeleted = false
          for (const applied of appliedOps) {
            if (applied.type !== OpType.STYLE_SET) continue
            if (
              styleRuleKey(applied.ruleType, applied.selector, applied.ruleBlockText) !==
              styleRuleKey(op.ruleType, op.selector, op.ruleBlockText)
            ) continue
            if (!applied.style) {
              // 远程已删除整条规则
              if (!op.style) bothDeleted = true
              else remoteDeleted = true
              continue
            }
            if (!style) continue
            for (const [key, value] of Object.entries(applied.style)) {
              if (key in style && isEqual(style[key], value)) delete style[key]
            }
          }
          // 本地与远程都删除了整条规则，无需再提交
          if (bothDeleted) return null
          // 远程已删除整条规则时，本地的修改必须整项重发（应用时按新增规则处理）
          if (remoteDeleted) return op
          if (!op.style) return op
          return style && Object.keys(style).length ? { ...op, style } : null
        }
        default:
          // ADD / REMOVE 等结构性操作整项比对
          return appliedOps.some((applied) => isEqual(applied, op)) ? null : op
      }
    })
    .filter((op): op is CollabOp => op !== null)
}

/**
 * 数据结构差异推导操作语义
 * @param from 基准画布数据
 * @param to 当前画布数据
 * @returns 操作列表
 */
export function deriveOps(from: CanvasStorageData, to: CanvasStorageData): CollabOp[] {
  // 删除类ops
  const removeOps: CollabOp[] = []
  // 非删除类ops
  const ops: CollabOp[] = []
  
  // 样式处理
  const fromRules = collectRules(from.styleRules)
  const toRules = collectRules(to.styleRules)
  for (const [key, { type, selector, ruleBlockText }] of fromRules) {
    // 删除整条旧规则
    if (!toRules.has(key)) {
      ops.push({
        type: OpType.STYLE_SET,
        selector,
        ruleType: type,
        ruleBlockText
        // 不设置style就表示删除规则
      })
    }
  }
  for (const [key, { type, selector, ruleBlockText, merged }] of toRules) {
    const old = fromRules.get(key)
    if (!old) {
      // 新增规则
      ops.push({
        type: OpType.STYLE_SET,
        selector,
        ruleType: type,
        ruleBlockText,
        style: cloneDeep(merged)
      })
    } else if (!isEqual(old.merged, merged)) {
      // 规则有变化，只记录变化的部分
      ops.push({
        type: OpType.STYLE_SET,
        selector,
        ruleType: type,
        ruleBlockText,
        style: diffProps(old.merged, merged) as Record<string, string | null>
      })
    }
  }

  // 节点移动&修改（根元素父节点使用空串）
  const oldMap = collectPositions(from.root)
  const newMap = collectPositions(to.root)
  // 同父级下位置发生变化的元素 id（由 walk 记录；跨父级的位置变化直接由 parentId 比对得出）
  const movedIds = new Set<string>()

  /** 元素的旧位置是否已失效：不在新树中（被删），或父级/同父位置发生了变化（移动、拖入新容器） */
  const positionLost = (id: string): boolean => {
    const pos = newMap.get(id)
    return !pos || pos.parentId !== oldMap.get(id)!.parentId || movedIds.has(id)
  }

  /** 节点是否随祖先元素一起被删掉 */
  const diesWithAncestor = (id: string): boolean => {
    let pid = oldMap.get(id)?.parentId ?? ''
    while (pid) {
      if (positionLost(pid)) return true
      pid = oldMap.get(pid)?.parentId ?? ''
    }
    return false
  }

  const walk = (list: CanvasElement[], parentId: string) => {
    const oldParentEl = oldMap.get(parentId)?.el
    const oldChildren: CanvasInnerElement[] =
      oldParentEl && isParentElement(oldParentEl) ? oldParentEl.children : []
    // 新列表中与旧列表同父元素的childId序列
    const newSeq = list.filter((el) => oldMap.get(el.id)?.parentId === parentId).map((el) => el.id)
    // 旧列表中与新列表同父元素的childId序列
    const oldSeq = oldChildren
      .filter((el) => newMap.get(el.id)?.parentId === parentId)
      .map((el) => el.id)

    list.forEach((el, index) => {
      const old = oldMap.get(el.id)
      if (!old) {
        // 新增以该元素为根的子树
        ops.push({ type: OpType.ADD, parentId, index, element: cloneDeep(el) })
        return
      }
      if (old.parentId !== parentId || prevOf(newSeq, el.id) !== prevOf(oldSeq, el.id)) {
        // 位置变化：旧位置由删除阶段统一摘除，这里只按新位置重新添加整棵子树
        movedIds.add(el.id)
        ops.push({ type: OpType.ADD, parentId, index, element: cloneDeep(el) })
        return
      }
      const props = diffProps(old.el, el, STRUCT_KEYS)
      if (Object.keys(props).length) {
        ops.push({ type: OpType.UPDATE, id: old.el.id, props })
      }
      if (isParentElement(el)) walk(el.children, el.id)
    })
  }
  // 根元素 parentId 以空字符串标识
  walk([to.root], '')

  // 节点删除
  for (const [id] of oldMap) {
    // 节点位置变化或节点消失都视为删除
    if (!positionLost(id) || diesWithAncestor(id)) continue
    removeOps.push({ type: OpType.REMOVE, id })
  }

  // 应用是应该先应用删除操作，后续新增操作使用到的index才是正确的下标
  return [...removeOps, ...ops]
}

/**
 * 应用操作列表
 */
export function applyOps(canvasData: CanvasStorageData, ops: CollabOp[]): CanvasStorageData {
  const data = cloneDeep(canvasData)
  data.root.children ??= []
  data.styleRules ??= []
  for (const op of ops) {
    switch (op.type) {
      case OpType.ADD: {
        // parentId 为空表示替换根元素，id 相同则无需处理
        if (op.parentId === '') {
          if (data.root.id !== op.element.id) {
            data.root = cloneDeep(op.element) as CanvasRootElement
          }
          break
        }
        const list = resolveChildren(data, op.parentId)
        // 父元素不存在或父元素不是容器元素或画布中已存在相同id的元素，直接跳过
        if (!list || findElementInTree(data.root, op.element.id)) break
        // index 基于删除全部应用后的目标位置，越界自动落末尾
        list.splice(Math.min(op.index, list.length), 0, cloneDeep(op.element) as CanvasInnerElement)
        break
      }
      case OpType.REMOVE: {
        detachElement(data, op.id)
        break
      }
      case OpType.UPDATE: {
        const el = findElementInTree(data.root, op.id)
        if (!el) break
        const props = el as unknown as Record<string, unknown>
        for (const [key, value] of Object.entries(op.props)) {
          // 跳过不可更新字段
          if (STRUCT_KEYS.has(key)) continue
          if (value === null) {
            delete props[key]
          } else {
            props[key] = value
          }
        }
        break
      }
      case OpType.STYLE_SET: {
        // 收集所有key匹配的规则
        const matches: ParsedCssRule[] = data.styleRules.filter(
          (r) =>
            styleRuleKey(r.type, r.selector, r.ruleBlockText) ===
            styleRuleKey(op.ruleType, op.selector, op.ruleBlockText)
        )
        if (!op.style) {
          // style缺省时删除整条规则
          data.styleRules = data.styleRules.filter((r) => !matches.includes(r))
          break
        }
        if (matches.length === 0) {
          // 基准画布中没有对应规则，则直接添加
          const style: Record<string, string> = {}
          for (const [k, v] of Object.entries(op.style)) {
            if (v !== null) style[k] = v
          }
          data.styleRules.push({ type: op.ruleType, selector: op.selector, ruleBlockText: op.ruleBlockText, style })
          break
        }
        // 更新样式声明
        const lastRule = matches[matches.length - 1]
        for (const [k, v] of Object.entries(op.style)) {
          if (v === null) {
            // value为null时，删除所有样式声明
            matches.forEach((r) => delete r.style[k])
            continue
          }
          // 所有包含k声明的规则
          const holders = matches.filter((r) => r.style[k] !== undefined)
          if (holders.length > 0) {
            // 更新全部声明
            holders.forEach((r) => { r.style[k] = v })
          } else {
            // 没有匹配的规则就在最后一个规则中加入
            lastRule.style[k] = v
          }
        }
        break
      }
    }
  }
  return data
}

/**
 * 过滤本地的冲突操作
 * @param localOps 本地未确认操作
 * @param remoteOps 远程操作
 * @param localBaseData 本地基准数据
 * @param remoteBaseData 远程操作应用后的画布数据
 */
export function filterLocalOps(
  localOps: CollabOp[],
  remoteOps: CollabOp[],
  localBaseData: CanvasStorageData,
  remoteBaseData: CanvasStorageData
): FilterLocalOpsResult {
  const remoteRemovedIds = new Set<string>()
  const remoteAddedIds = new Set<string>()
  const remoteStyleRemoveKeys = new Set<string>()

  for (const op of remoteOps) {
    switch (op.type) {
      case OpType.REMOVE: {
        // 收集被删元素的整棵子树 id（含根元素本身）
        const el = findElementInTree(localBaseData.root, op.id)
        if (el) collectSubtreeIds(el, remoteRemovedIds)
        break
      }
      case OpType.ADD: {
        collectSubtreeIds(op.element, remoteAddedIds)
        break
      }
      case OpType.STYLE_SET: {
        // 仅记录整条规则的删除
        if (!op.style) {
          const key = styleRuleKey(op.ruleType, op.selector, op.ruleBlockText)
          remoteStyleRemoveKeys.add(key)
        }
        break
      }
    }
  }

  // 真正消失的远程元素
  const realRemovedIds = new Set([...remoteRemovedIds].filter((id) => !remoteAddedIds.has(id)))

  // 远程画布全部元素 id
  const remoteBaseIds = collectSubtreeIds(remoteBaseData.root)
  // 本地基准画布全部元素 id
  const localBaseIds = collectSubtreeIds(localBaseData.root)
  // 本地被删除的元素
  const localRemovedIds = new Set(
    localOps.filter((o) => o.type === OpType.REMOVE).map((o) => o.id)
  )
  // 本地的被移动元素
  const localMovedIds = new Set(
    localOps
      .filter((o) => o.type === OpType.ADD)
      .map((o) => o.element.id)
      .filter((id) => localRemovedIds.has(id))
  )

  // 是否有本地操作被丢弃
  let dropped = false
  const ops = localOps
    .map((op): CollabOp | null => {
      switch (op.type) {
        case OpType.ADD: {
          // 新增元素被远程删除
          if (remoteRemovedIds.has(op.element.id)) {
            dropped = true
            return null
          }
          // 目标父级被远程删除
          if (realRemovedIds.has(op.parentId)) {
            dropped = true
            return null
          }
          // 远程把目标父级挪进了该元素的子树，会形成循环嵌套
          const remoteEl = findElementInTree(remoteBaseData.root, op.element.id)
          if ((remoteEl && isParentElement(remoteEl) && findElementInList(remoteEl.children, op.parentId))) {
            dropped = true
            return null
          }
          // 新元素代表的子树中不允许出现与当前画布已有元素相同的id
          if (op.parentId !== '' && !localBaseIds.has(op.element.id)) {
            const subTreeIds = collectSubtreeIds(op.element)
            let hasDuplicate = false
            for (const id of subTreeIds) {
              if (remoteBaseIds.has(id)) {
                hasDuplicate = true
                break
              }
            }
            if (hasDuplicate) {
              dropped = true
              return null
            }
          }
          return op
        }
        case OpType.REMOVE: {
          // 目标已被远程删除
          if (realRemovedIds.has(op.id)) {
            dropped = true
            return null
          }
          // 移动本质就是删除+新增，如果新增操作已存在冲突，则配对的删除也不应该保留
          if (localMovedIds.has(op.id) && remoteRemovedIds.has(op.id)) {
            dropped = true
            return null
          }
          return op
        }
        case OpType.UPDATE: {
          // 目标已被远程删除
          if (realRemovedIds.has(op.id)) {
            dropped = true
            return null
          }
          return op
        }
        case OpType.STYLE_SET: {
          const key = styleRuleKey(op.ruleType, op.selector, op.ruleBlockText)
          // 整条规则已被远程删除
          if (op.style && remoteStyleRemoveKeys.has(key)) {
            dropped = true
            return null
          }
          return op
        }
        default:
          return op
      }
    })
    .filter((op): op is CollabOp => op !== null)

  // 本地移动的add部分被丢弃时，配对的remove也要丢弃，否则元素会被误删
  const keptAddIds = new Set(
    ops.filter((o) => o.type === OpType.ADD).map((o) => o.element.id)
  )
  const result = ops.filter((op) => {
    if (op.type === OpType.REMOVE && localMovedIds.has(op.id) && !keptAddIds.has(op.id)) {
      dropped = true
      return false
    }
    return true
  })

  return { ops: result, dropped }
}

/**
 * 本地画布变基到远程画布上
 * @param localBaseData 本地重连前的基准
 * @param localCanvasData 本地当前画布
 * @param remoteBaseData 重连后服务端下发的基准画布
 * @param sentLocalOps 断线前已发送但未确认的操作
 */
export function rebaseLocalOps(
  localBaseData: CanvasStorageData,
  localCanvasData: CanvasStorageData,
  remoteBaseData: CanvasStorageData,
  sentLocalOps: CollabOp[] = []
): RebaseLocalOpsResult {
  // 本地最新状态-本地基准=本地操作列表
  const localOps = deriveOps(localBaseData, localCanvasData)
  // 远程基准-本地基准=（断线期间的）远程操作列表
  const remoteOps = deriveOps(localBaseData, remoteBaseData);
  // 远程列表去掉被应用的部分，本地列表去掉已生效的部分
  const { remoteOps: remainRemoteOps, localOps: remainLocalOps } = excludeSentOps(
    remoteOps,
    sentLocalOps,
    localOps
  );
  // 过滤掉本地操作中和远程操作相冲突的部分
  const { ops, dropped } = filterLocalOps(remainLocalOps, remainRemoteOps, localBaseData, remoteBaseData);
  const canvasData = ops.length ? applyOps(remoteBaseData, ops) : cloneDeep(remoteBaseData)
  return { canvasData, ops, dropped }
}
