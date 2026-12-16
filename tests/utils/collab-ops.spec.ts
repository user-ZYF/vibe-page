import { describe, expect, it } from 'vitest';
import { cloneDeep } from 'lodash';
import type { CanvasInnerElement, CanvasStorageData } from '@/types/canvas';
import { CanvasElementTypeEnum } from '@/constants/canvas';
import { deriveOps, applyOps, filterLocalOps, rebaseLocalOps, excludeSentOps } from '@/utils/collab-ops';
import { CollabOpTypeEnum as OpType } from '@/constants/collab';
import { StyleRuleTypeEnum } from '@/constants/style';
import type { CollabAddOp, CollabOp } from '@/api/model/collab';

/** 构造测试元素 */
function el(id: string, props: Record<string, unknown> = {}) {
  return { id, type: 1, classes: [], children: [], alias: id, ...props } as unknown as CanvasInnerElement;
}

/** 构造测试画布数据 */
function makeCanvasData(children: CanvasInnerElement[]): CanvasStorageData {
  return {
    root: { id: 'root', type: CanvasElementTypeEnum.ROOT, classes: [], children },
    styleRules: [],
  };
}

function ids(data: CanvasStorageData): string[] {
  return data.root.children.map((c) => c.id);
}

describe('deriveOps', () => {
  it('无差异时返回空数组', () => {
    const base = makeCanvasData([el('a')]);
    expect(deriveOps(base, cloneDeep(base))).toHaveLength(0);
  });

  it('新增元素产生 add 操作', () => {
    const base = makeCanvasData([el('a')]);
    const next = makeCanvasData([el('a'), el('b', { text: 'hi' })]);
    const ops = deriveOps(base, next)!;
    expect(ops).toHaveLength(1);
    expect(ops[0].type).toBe(OpType.ADD);
    expect((ops[0] as { index: number }).index).toBe(1);
  });

  it('属性变化产生 update 操作', () => {
    const base = makeCanvasData([el('a', { text: 'x' })]);
    const next = makeCanvasData([el('a', { text: 'y' })]);
    const ops = deriveOps(base, next)!;
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ type: OpType.UPDATE, id: 'a', props: { text: 'y' } });
  });

  it('删除元素产生 remove 操作（嵌套只发最外层）', () => {
    const base = makeCanvasData([el('p', { children: [el('c')] })]);
    const next = makeCanvasData([]);
    const ops = deriveOps(base, next)!;
    expect(ops.filter((o) => o.type === OpType.REMOVE)).toHaveLength(1);
  });

  it('位置变化产生 remove+add 操作对', () => {
    const base = makeCanvasData([el('a'), el('b'), el('c')]);
    const next = makeCanvasData([el('a'), el('c'), el('b')]);
    const ops = deriveOps(base, next)!;
    expect(ops).toEqual([
      { type: OpType.REMOVE, id: 'b' },
      { type: OpType.REMOVE, id: 'c' },
      { type: OpType.ADD, parentId: 'root', index: 1, element: next.root.children[1] },
      { type: OpType.ADD, parentId: 'root', index: 2, element: next.root.children[2] },
    ]);
  });

  it('根元素 id 变更按 删除+新增 语义产生 add/remove 操作', () => {
    const base = makeCanvasData([el('a')]);
    const next = makeCanvasData([el('a')]);
    next.root.id = 'root-new';
    const ops = deriveOps(base, next)!;
    expect(ops).toEqual([
      { type: OpType.REMOVE, id: 'root' },
      { type: OpType.ADD, parentId: '', index: 0, element: next.root },
    ]);
  });
});

describe('applyOps', () => {
  it('往返可逆：derive + apply 还原目标数据', () => {
    const base = makeCanvasData([el('a', { text: 'x' }), el('b')]);
    const target = makeCanvasData([el('b'), el('a', { text: 'y' }), el('n')]);
    const result = applyOps(base, deriveOps(base, target)!);
    expect(result).toEqual(target);
  });

  it('目标不存在的操作自动跳过', () => {
    const base = makeCanvasData([el('a')]);
    const ops: CollabOp[] = [
      { type: OpType.REMOVE, id: 'ghost' },
      { type: OpType.UPDATE, id: 'ghost', props: { text: 'x' } },
    ];
    expect(applyOps(base, ops)).toEqual(base);
  });

  it('不修改入参', () => {
    const base = makeCanvasData([el('a')]);
    applyOps(base, [{ type: OpType.REMOVE, id: 'a' }]);
    expect(base.root.children).toHaveLength(1);
  });

  it('parentId 为空的 add 操作替换根元素', () => {
    const base = makeCanvasData([el('a')]);
    const next = makeCanvasData([el('a')]);
    next.root.id = 'root-new';
    const result = applyOps(base, deriveOps(base, next)!);
    expect(result).toEqual(next);
  });

  it('update 操作不可修改结构字段（含元素 id）', () => {
    const base = makeCanvasData([el('a', { text: 'x' })]);
    const result = applyOps(base, [
      { type: OpType.UPDATE, id: 'a', props: { id: 'b', type: 2, text: 'y' } },
    ]);
    expect(result.root.children[0]).toMatchObject({ id: 'a', type: 1, text: 'y' });
  });
});

describe('filterLocalOps', () => {
  it('互不干扰的操作全部保留', () => {
    const base = makeCanvasData([el('a', { text: 'x' }), el('b', { text: 'y' })]);
    const localOps: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'local' } }];
    const remoteOps: CollabOp[] = [{ type: OpType.UPDATE, id: 'b', props: { text: 'remote' } }];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toEqual(localOps);
    expect(dropped).toBe(false);
  });

  it('远程删除的元素：本地相关操作全部丢弃', () => {
    const base = makeCanvasData([el('p', { children: [el('c')] })]);
    const localOps: CollabOp[] = [
      { type: OpType.UPDATE, id: 'c', props: { text: 'x' } },
      { type: OpType.REMOVE, id: 'p' },
    ];
    const remoteOps: CollabOp[] = [{ type: OpType.REMOVE, id: 'p' }];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toHaveLength(0);
    expect(dropped).toBe(true);
  });

  it('同元素同字段冲突：本地修改完整保留，重放后覆盖远程值（LWW）', () => {
    const base = makeCanvasData([el('a', { text: 'x', alias: 'a' })]);
    const localOps: CollabOp[] = [
      { type: OpType.UPDATE, id: 'a', props: { text: 'local', alias: 'mine' } },
    ];
    const remoteOps: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'remote' } }];
    const remoteBase = applyOps(base, remoteOps);
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, remoteBase);
    expect(ops).toEqual(localOps);
    expect(dropped).toBe(false);
    // 重放到远程结果之上：本地值覆盖远程同名属性
    const merged = applyOps(remoteBase, ops);
    expect(merged.root.children[0]).toMatchObject({ text: 'local', alias: 'mine' });
  });

  it('同元素移动冲突：本地移动（remove+add 对）丢弃', () => {
    const base = makeCanvasData([el('a'), el('b')]);
    const localOps: CollabOp[] = [
      { type: OpType.REMOVE, id: 'a' },
      { type: OpType.ADD, parentId: 'root', index: 1, element: el('a') },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.REMOVE, id: 'a' },
      { type: OpType.ADD, parentId: 'root', index: 0, element: el('a') },
    ];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toHaveLength(0);
    expect(dropped).toBe(true);
  });

  it('远程将目标父级移入被移元素的深层子树：本地移动丢弃（防循环引用）', () => {
    const base = makeCanvasData([el('x', { children: [el('a', { children: [el('c')] })] }), el('p'), el('b')]);
    const localOps: CollabOp[] = [
      { type: OpType.REMOVE, id: 'x' },
      { type: OpType.ADD, parentId: 'p', index: 0, element: el('x') },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.REMOVE, id: 'p' },
      { type: OpType.ADD, parentId: 'c', index: 0, element: el('p') },
    ];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toHaveLength(0);
    expect(dropped).toBe(true);
  });

  it('远程将目标父级移入新增元素包裹的已有元素下：本地 add 丢弃（防循环嵌套）', () => {
    const base = makeCanvasData([el('e'), el('p')]);
    const localOps: CollabOp[] = [
      {
        type: OpType.ADD,
        parentId: 'p',
        index: 0,
        element: el('w', { children: [el('e')] }) as unknown as CollabAddOp['element'],
      },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.REMOVE, id: 'p' },
      { type: OpType.ADD, parentId: 'e', index: 0, element: el('p') },
    ];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toHaveLength(0);
    expect(dropped).toBe(true);
  });

  it('前序 op 已置 dropped 时，id 不冲突的本地 add 仍保留', () => {
    const base = makeCanvasData([el('a'), el('b')]);
    const localOps: CollabOp[] = [
      { type: OpType.UPDATE, id: 'a', props: { text: 'local' } },
      {
        type: OpType.ADD,
        parentId: 'b',
        index: 0,
        element: el('n') as unknown as CollabAddOp['element'],
      },
    ];
    const remoteOps: CollabOp[] = [{ type: OpType.REMOVE, id: 'a' }];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toEqual([localOps[1]]);
    expect(dropped).toBe(true);
  });

  it('远程移动目标父级到无关位置：本地移动保留', () => {
    const base = makeCanvasData([el('x', { children: [el('a')] }), el('p'), el('b')]);
    const localOps: CollabOp[] = [
      { type: OpType.REMOVE, id: 'x' },
      { type: OpType.ADD, parentId: 'p', index: 0, element: el('x', { children: [el('a')] }) },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.REMOVE, id: 'p' },
      { type: OpType.ADD, parentId: 'b', index: 0, element: el('p') },
    ];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toEqual(localOps);
    expect(dropped).toBe(false);
  });

  it('样式修改产生带属性补丁的 style-set 操作', () => {
    const rule = (style: Record<string, string>) => [
      { type: 0, selector: '.a', style },
    ] as CanvasStorageData['styleRules'];
    const base = makeCanvasData([]);
    base.styleRules = rule({ color: 'red', margin: '0' });
    const next = makeCanvasData([]);
    next.styleRules = rule({ color: 'blue', padding: '4px' });
    const ops = deriveOps(base, next)!;
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({
      type: OpType.STYLE_SET,
      selector: '.a',
      style: { color: 'blue', margin: null, padding: '4px' },
    });
  });

  it('style-set 补丁按属性合并，不覆盖未修改属性', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 0, selector: '.a', style: { color: 'red', margin: '0' } },
    ] as CanvasStorageData['styleRules'];
    const next = cloneDeep(base);
    next.styleRules![0].style.color = 'blue';
    const result = applyOps(base, deriveOps(base, next)!);
    expect(result.styleRules![0].style).toEqual({ color: 'blue', margin: '0' });
  });

  it('同一样式规则不同属性无冲突：本地补丁保留', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 0, selector: '.a', style: { color: 'red', margin: '0' } },
    ] as CanvasStorageData['styleRules'];
    const localOps: CollabOp[] = [
      { type: OpType.STYLE_SET, selector: '.a', ruleType: StyleRuleTypeEnum.UNDEFINED, style: { color: 'blue' } },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.STYLE_SET, selector: '.a', ruleType: StyleRuleTypeEnum.UNDEFINED, style: { margin: '4px' } },
    ];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toHaveLength(1);
    expect(dropped).toBe(false);
    // 本地补丁合并到远程规则上：color 用本地值，margin 保留远程值
    const merged = applyOps(applyOps(base, remoteOps), ops);
    expect(merged.styleRules![0].style).toEqual({ color: 'blue', margin: '4px' });
  });

  it('同一样式规则同名属性冲突：本地补丁完整保留，重放后覆盖远程值（LWW）', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 0, selector: '.a', style: { color: 'red' } },
    ] as CanvasStorageData['styleRules'];
    const localOps: CollabOp[] = [
      {
        type: OpType.STYLE_SET,
        selector: '.a',
        ruleType: StyleRuleTypeEnum.UNDEFINED,
        style: { color: 'blue', margin: '2px' },
      },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.STYLE_SET, selector: '.a', ruleType: StyleRuleTypeEnum.UNDEFINED, style: { color: 'green' } },
    ];
    const remoteBase = applyOps(base, remoteOps);
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, remoteBase);
    expect(ops).toEqual(localOps);
    expect(dropped).toBe(false);
    const merged = applyOps(remoteBase, ops);
    expect(merged.styleRules![0].style).toEqual({ color: 'blue', margin: '2px' });
  });

  it('远程删除整条规则：本地属性补丁丢弃', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 0, selector: '.a', style: { color: 'red' } },
    ] as CanvasStorageData['styleRules'];
    const localOps: CollabOp[] = [
      { type: OpType.STYLE_SET, selector: '.a', ruleType: StyleRuleTypeEnum.UNDEFINED, style: { color: 'blue' } },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.STYLE_SET, selector: '.a', ruleType: StyleRuleTypeEnum.UNDEFINED },
    ];
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    expect(ops).toHaveLength(0);
    expect(dropped).toBe(true);
  });

  it('远程修改规则属性：本地删除整条规则保留，重放后规则移除', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 0, selector: '.a', style: { color: 'red' } },
    ] as CanvasStorageData['styleRules'];
    const localOps: CollabOp[] = [
      { type: OpType.STYLE_SET, selector: '.a', ruleType: StyleRuleTypeEnum.UNDEFINED },
    ];
    const remoteOps: CollabOp[] = [
      { type: OpType.STYLE_SET, selector: '.a', ruleType: StyleRuleTypeEnum.UNDEFINED, style: { color: 'green' } },
    ];
    const remoteBase = applyOps(base, remoteOps);
    const { ops, dropped } = filterLocalOps(localOps, remoteOps, base, remoteBase);
    expect(ops).toEqual(localOps);
    expect(dropped).toBe(false);
    const merged = applyOps(remoteBase, ops);
    expect(merged.styleRules).toHaveLength(0);
  });

  it('同名多条规则按级联合并比对：前序规则修改也能产生补丁', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 0, selector: '.a', style: { color: 'red' } },
      { type: 0, selector: '.a', style: { margin: '0' } },
    ] as CanvasStorageData['styleRules'];
    const next = cloneDeep(base);
    next.styleRules![0].style.color = 'blue';
    const ops = deriveOps(base, next)!;
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ type: OpType.STYLE_SET, selector: '.a', style: { color: 'blue' } });
    const result = applyOps(base, ops);
    // 补丁写回含该属性的规则，其余同名规则不受影响
    expect(result.styleRules).toEqual(next.styleRules);
  });

  it('删除规则时整条同名规则集一并移除', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 0, selector: '.a', style: { color: 'red' } },
      { type: 0, selector: '.a', style: { margin: '0' } },
      { type: 0, selector: '.b', style: { padding: '4px' } },
    ] as CanvasStorageData['styleRules'];
    const next = makeCanvasData([]);
    next.styleRules = [base.styleRules![2]];
    const ops = deriveOps(base, next)!;
    const result = applyOps(base, ops);
    expect(result.styleRules).toEqual(next.styleRules);
  });

  it('多条 AT_RULE 规则互不干扰（按 ruleBlockText 区分）', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: 3, selector: '', style: {}, ruleBlockText: '@media a { x: 1 }' },
      { type: 3, selector: '', style: {}, ruleBlockText: '@media b { y: 2 }' },
    ] as CanvasStorageData['styleRules'];
    const next = cloneDeep(base);
    next.styleRules!.splice(0, 1);
    const ops = deriveOps(base, next)!;
    const result = applyOps(base, ops);
    // 只应删除 @media a，@media b 保留
    expect(result.styleRules).toHaveLength(1);
    expect(result.styleRules![0].ruleBlockText).toBe('@media b { y: 2 }');
  });

  it('同选择器的多条 RAW 完整规则互不干扰（按 ruleBlockText 区分）', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: StyleRuleTypeEnum.RAW, selector: '.a', style: {}, ruleBlockText: '.a { color: red; }' },
      { type: StyleRuleTypeEnum.RAW, selector: '.a', style: {}, ruleBlockText: '.a { color: blue; }' },
    ] as CanvasStorageData['styleRules'];
    const next = cloneDeep(base);
    next.styleRules!.splice(0, 1);
    const ops = deriveOps(base, next)!;
    const result = applyOps(base, ops);
    expect(result.styleRules).toHaveLength(1);
    expect(result.styleRules![0].ruleBlockText).toBe('.a { color: blue; }');
  });

  it('端到端：远程删除 + 本地修改同元素，合并后结果正确', () => {
    const base = makeCanvasData([el('a', { text: 'x' }), el('b')]);
    const localOps = deriveOps(base, makeCanvasData([el('a', { text: 'local' }), el('b')]))!;
    const remoteOps: CollabOp[] = [{ type: OpType.REMOVE, id: 'a' }];
    const { ops } = filterLocalOps(localOps, remoteOps, base, applyOps(base, remoteOps));
    const remoteBase = applyOps(base, remoteOps);
    const newLocal = ops.length ? applyOps(remoteBase, ops) : remoteBase;
    expect(ids(newLocal)).toEqual(['b']);
  });
});

describe('excludeSentOps', () => {
  it('剔除与已发送操作完全一致的项', () => {
    const ops: CollabOp[] = [
      { type: OpType.UPDATE, id: 'a', props: { text: 'x' } },
      { type: OpType.REMOVE, id: 'b' },
    ];
    const sent: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'x' } }];

    expect(excludeSentOps(ops, sent).remoteOps).toEqual([{ type: OpType.REMOVE, id: 'b' }]);
  });

  it('每条已发送操作至多消费一次匹配', () => {
    const op: CollabOp = { type: OpType.UPDATE, id: 'a', props: { text: 'x' } };

    expect(excludeSentOps([op, { ...op }], [op]).remoteOps).toEqual([op]);
  });

  it('值不同的操作不会被误剔除', () => {
    const ops: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'remote' } }];
    const sent: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'local' } }];

    expect(excludeSentOps(ops, sent).remoteOps).toEqual(ops);
  });

  describe('本地操作剔除', () => {
    const rt = StyleRuleTypeEnum.UNDEFINED;

    it('UPDATE：已生效字段被剔除，离线新增字段保留', () => {
      const applied: CollabOp = { type: OpType.UPDATE, id: 'a', props: { text: 'local' } };
      const local: CollabOp[] = [
        { type: OpType.UPDATE, id: 'a', props: { text: 'local', alias: 'offline' } },
      ];

      const { remoteOps, localOps } = excludeSentOps([applied], [applied], local);

      expect(remoteOps).toHaveLength(0);
      expect(localOps).toEqual([{ type: OpType.UPDATE, id: 'a', props: { alias: 'offline' } }]);
    });

    it('UPDATE：字段全部生效后整条剔除', () => {
      const applied: CollabOp = { type: OpType.UPDATE, id: 'a', props: { text: 'local' } };

      const { localOps } = excludeSentOps([applied], [applied], [applied]);

      expect(localOps).toHaveLength(0);
    });

    it('UPDATE：不同元素或不同值的字段不受影响', () => {
      const applied: CollabOp = { type: OpType.UPDATE, id: 'a', props: { text: 'local' } };
      const local: CollabOp[] = [
        { type: OpType.UPDATE, id: 'b', props: { text: 'local' } },
        { type: OpType.UPDATE, id: 'a', props: { text: 'changed-again' } },
      ];

      const { localOps } = excludeSentOps([applied], [applied], local);

      expect(localOps).toEqual(local);
    });

    it('STYLE_SET：本地补丁剔除与已发送值相同的声明', () => {
      const applied: CollabOp = {
        type: OpType.STYLE_SET, selector: '.a', ruleType: rt, style: { color: 'blue' },
      };
      const local: CollabOp = {
        type: OpType.STYLE_SET, selector: '.a', ruleType: rt, style: { color: 'blue', margin: '2px' },
      };

      const { remoteOps, localOps } = excludeSentOps([applied], [applied], [local]);

      expect(remoteOps).toHaveLength(0);
      expect(localOps).toEqual([{ ...local, style: { margin: '2px' } }]);
    });

    it('STYLE_SET：补丁声明全部生效后整条剔除', () => {
      const applied: CollabOp = {
        type: OpType.STYLE_SET, selector: '.a', ruleType: rt, style: { color: 'blue' },
      };

      const { localOps } = excludeSentOps([applied], [applied], [{ ...applied }]);

      expect(localOps).toHaveLength(0);
    });

    it('STYLE_SET：值不同或选择器不同的操作不受影响', () => {
      const applied: CollabOp = {
        type: OpType.STYLE_SET, selector: '.a', ruleType: rt, style: { color: 'blue' },
      };
      const local: CollabOp[] = [
        { type: OpType.STYLE_SET, selector: '.a', ruleType: rt, style: { color: 'red' } },
        { type: OpType.STYLE_SET, selector: '.b', ruleType: rt, style: { color: 'blue' } },
      ];

      const { localOps } = excludeSentOps([applied], [applied], local);

      expect(localOps).toEqual(local);
    });

    it('STYLE_SET：远程删除整条规则时本地补丁整项重发', () => {
      const applied: CollabOp = { type: OpType.STYLE_SET, selector: '.a', ruleType: rt };
      const local: CollabOp = {
        type: OpType.STYLE_SET, selector: '.a', ruleType: rt, style: { color: 'blue' },
      };

      const { localOps } = excludeSentOps([applied], [applied], [local]);

      expect(localOps).toEqual([local]);
    });

    it('STYLE_SET：本地与远程都删除整条规则时本地操作剔除', () => {
      const applied: CollabOp = { type: OpType.STYLE_SET, selector: '.a', ruleType: rt };

      const { localOps } = excludeSentOps([applied], [applied], [{ ...applied }]);

      expect(localOps).toHaveLength(0);
    });

    it('STYLE_SET：本地删除整条规则时，已发送的属性补丁不影响删除意图', () => {
      const applied: CollabOp = {
        type: OpType.STYLE_SET, selector: '.a', ruleType: rt, style: { color: 'blue' },
      };
      const local: CollabOp = { type: OpType.STYLE_SET, selector: '.a', ruleType: rt };

      const { localOps } = excludeSentOps([applied], [applied], [local]);

      expect(localOps).toEqual([local]);
    });

    it('REMOVE / ADD 等结构操作按整项比对剔除', () => {
      const applied: CollabOp = { type: OpType.REMOVE, id: 'a' };
      const other: CollabOp = { type: OpType.REMOVE, id: 'b' };

      const { localOps } = excludeSentOps([applied], [applied], [applied, other]);

      expect(localOps).toEqual([other]);
    });
  });
});

describe('rebaseLocalOps', () => {
  it('本地非冲突修改重放到远程最新画布后仍需提交', () => {
    const base = makeCanvasData([el('a', { text: 'x' }), el('b', { text: 'y' })]);
    const local = makeCanvasData([el('a', { text: 'local' }), el('b', { text: 'y' })]);
    const remote = makeCanvasData([el('a', { text: 'x' }), el('b', { text: 'remote' })]);

    const result = rebaseLocalOps(base, local, remote);

    expect(result.canvasData).toEqual(
      makeCanvasData([el('a', { text: 'local' }), el('b', { text: 'remote' })]),
    );
    expect(result.ops).toEqual([{ type: OpType.UPDATE, id: 'a', props: { text: 'local' } }]);
    expect(result.dropped).toBe(false);
  });

  it('已发送未确认的操作被服务端应用后去重收敛，不误报冲突', () => {
    const base = makeCanvasData([el('a', { text: 'x' }), el('b', { text: 'y' })]);
    const local = makeCanvasData([el('a', { text: 'local' }), el('b', { text: 'y' })]);
    const remote = makeCanvasData([el('a', { text: 'local' }), el('b', { text: 'remote' })]);
    const sent: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'local' } }];

    const result = rebaseLocalOps(base, local, remote, sent);

    expect(result.canvasData).toEqual(remote);
    expect(result.ops).toHaveLength(0);
    expect(result.dropped).toBe(false);
  });

  it('同一元素已发送的字段生效后，只提交离线期间新增的字段修改', () => {
    const base = makeCanvasData([el('a', { text: 'x' })]);
    const local = makeCanvasData([el('a', { text: 'local', alias: 'offline' })]);
    const remote = makeCanvasData([el('a', { text: 'local' })]);
    const sent: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'local' } }];

    const result = rebaseLocalOps(base, local, remote, sent);

    expect(result.canvasData).toEqual(local);
    expect(result.ops).toEqual([{ type: OpType.UPDATE, id: 'a', props: { alias: 'offline' } }]);
    expect(result.dropped).toBe(false);
  });

  it('已发送未确认的操作未被服务端应用时仍会重发', () => {
    const base = makeCanvasData([el('a', { text: 'x' }), el('b', { text: 'y' })]);
    const local = makeCanvasData([el('a', { text: 'local' }), el('b', { text: 'y' })]);
    const remote = makeCanvasData([el('a', { text: 'x' }), el('b', { text: 'remote' })]);
    const sent: CollabOp[] = [{ type: OpType.UPDATE, id: 'a', props: { text: 'local' } }];

    const result = rebaseLocalOps(base, local, remote, sent);

    expect(result.canvasData).toEqual(
      makeCanvasData([el('a', { text: 'local' }), el('b', { text: 'remote' })]),
    );
    expect(result.ops).toEqual(sent);
    expect(result.dropped).toBe(false);
  });

  it('同字段冲突时本地修改重放覆盖远程值并继续提交（LWW）', () => {
    const base = makeCanvasData([el('a', { text: 'x' })]);
    const local = makeCanvasData([el('a', { text: 'local' })]);
    const remote = makeCanvasData([el('a', { text: 'remote' })]);

    const result = rebaseLocalOps(base, local, remote);

    expect(result.canvasData).toEqual(local);
    expect(result.ops).toEqual([{ type: OpType.UPDATE, id: 'a', props: { text: 'local' } }]);
    expect(result.dropped).toBe(false);
  });

  it('离线修改的元素被远程删除时本地修改被裁剪', () => {
    const base = makeCanvasData([el('a', { text: 'x' }), el('b')]);
    const local = makeCanvasData([el('a', { text: 'local' }), el('b')]);
    const remote = makeCanvasData([el('b')]);

    const result = rebaseLocalOps(base, local, remote);

    expect(result.canvasData).toEqual(remote);
    expect(result.ops).toHaveLength(0);
    expect(result.dropped).toBe(true);
  });

  it('离线新增元素在父级未被远程删除时保留', () => {
    const base = makeCanvasData([el('a')]);
    const local = makeCanvasData([el('a'), el('n', { text: 'new' })]);
    const remote = makeCanvasData([el('a', { text: 'remote' })]);

    const result = rebaseLocalOps(base, local, remote);

    expect(ids(result.canvasData)).toEqual(['a', 'n']);
    expect(result.canvasData.root.children[0]).toMatchObject({ text: 'remote' });
    expect(result.ops).toHaveLength(1);
    expect(result.dropped).toBe(false);
  });

  it('已发送的样式补丁被应用后，只提交离线新增的样式修改', () => {
    const base = makeCanvasData([]);
    base.styleRules = [
      { type: StyleRuleTypeEnum.UNDEFINED, selector: '.a', style: { color: 'red' } },
    ];
    const local = cloneDeep(base);
    local.styleRules![0].style = { color: 'blue', margin: '2px' };
    const remote = cloneDeep(base);
    remote.styleRules![0].style.color = 'blue';
    // 断线前已发送的补丁：color 改为 blue
    const sent = deriveOps(base, remote);

    const result = rebaseLocalOps(base, local, remote, sent);

    expect(result.ops).toHaveLength(1);
    expect(result.ops[0]).toMatchObject({
      type: OpType.STYLE_SET,
      selector: '.a',
      style: { margin: '2px' },
    });
    expect(result.canvasData).toEqual(local);
    expect(result.dropped).toBe(false);
  });
});
