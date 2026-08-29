<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { useAuthStore } from '@/stores/auth';
import {
  transactionApi, expenseTypeApi, expenseItemApi, contractApi2,
} from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();
const auth = useAuthStore();

const direction = ref<'expense' | 'income'>('expense');
const LINKABLE_TYPES = ['材料采购', '委托加工', '现金支出', '销售收入', '现金收入'];

const form = reactive({
  type: '',
  amount: '',
  unit: '全公司',
  customerId: null as number | null,
  productId: null as number | null,
  category: '',
  contractId: null as number | null,
  date: new Date().toISOString().slice(0, 10),
  note: '',
});

const typeOptions = computed(() =>
  expenseTypes.value.filter((t) => t.direction === direction.value && t.enabled !== false),
);
const expenseTypes = ref<any[]>([]);
const miscItems = ref<any[]>([]);
const processingItems = ref<any[]>([]);

const linkCfg = computed(() => {
  const t = expenseTypes.value.find((x) => x.name === form.type);
  if (!t) return { customer: true, product: true, cat: null };
  return { customer: !!t.link_customer, product: !!t.link_product, cat: t.link_cat || null };
});
const needContract = computed(() => LINKABLE_TYPES.includes(form.type));
const filteredMiscItems = computed(() =>
  linkCfg.value.cat === 'misc' ? miscItems.value : linkCfg.value.cat === 'processing' ? processingItems.value : [],
);

async function loadMeta() {
  expenseTypes.value = await expenseTypeApi.list();
  const [misc, proc] = await Promise.all([
    expenseItemApi.list('misc'),
    expenseItemApi.list('processing'),
  ]);
  miscItems.value = misc;
  processingItems.value = proc;
}

function setDirection(dir: 'expense' | 'income') {
  direction.value = dir;
  form.type = '';
}

function onTypeChange() {
  if (!linkCfg.value.cat) form.category = '';
  if (!linkCfg.value.customer) form.customerId = null;
  if (!linkCfg.value.product) form.productId = null;
  if (!needContract.value) form.contractId = null;
}

const contractOptions = computed(() => {
  const wantDir = direction.value === 'income' ? 'sale' : 'purchase';
  return data.contracts.filter((c: any) => (c.direction || 'sale') === wantDir);
});

const signedAmount = computed(() => {
  const a = parseFloat(form.amount);
  if (isNaN(a) || a <= 0) return null;
  return direction.value === 'income' ? Math.abs(a) : -Math.abs(a);
});

async function submit() {
  if (!form.type) return ElMessage.error('请选择交易类型');
  if (signedAmount.value === null) return ElMessage.error('金额必须为有效正数');
  if (!form.date) return ElMessage.error('请选择日期');
  try {
    await transactionApi.create({
      amount: signedAmount.value,
      type: form.type,
      unit: form.unit,
      customer_id: linkCfg.value.customer ? form.customerId : null,
      product_id: linkCfg.value.product ? form.productId : null,
      category: linkCfg.value.cat ? form.category || null : null,
      contract_id: needContract.value ? form.contractId : null,
      date: form.date,
      note: form.note,
    });
    ElMessage.success('录入成功');
    form.amount = '';
    form.note = '';
    await data.refresh();
  } catch (err: any) {
    ElMessage.error('录入失败：' + err.message);
  }
}

// 编辑弹窗
const editVisible = ref(false);
const editForm = reactive({
  id: 0,
  type: '',
  amount: '',
  unit: '全公司',
  category: '',
  customerId: null as number | null,
  productId: null as number | null,
  contractId: null as number | null,
  date: '',
  note: '',
});
const editDirection = computed(() => (parseFloat(editForm.amount) >= 0 ? 'income' : 'expense'));
const editLinkCfg = computed(() => {
  const t = expenseTypes.value.find((x) => x.name === editForm.type);
  return t ? { customer: !!t.link_customer, product: !!t.link_product, cat: t.link_cat || null } : { customer: true, product: true, cat: null };
});

async function openEdit(row: any) {
  const isIncome = row.amount > 0;
  const cfg = expenseTypes.value.find((t) => t.name === row.type);
  editForm.id = row.id;
  editForm.type = row.type;
  editForm.amount = String(Math.abs(row.amount));
  editForm.unit = row.unit;
  editForm.category = row.category || '';
  editForm.customerId = row.customer_id || null;
  editForm.productId = row.product_id || null;
  editForm.contractId = row.contract_id || null;
  editForm.date = row.date;
  editForm.note = row.note || '';
  editVisible.value = true;
  void isIncome; void cfg;
}

async function saveEdit() {
  const a = parseFloat(editForm.amount);
  if (isNaN(a) || a <= 0) return ElMessage.error('金额必须为有效正数');
  const cfg = editLinkCfg.value;
  const signed = editDirection.value === 'income' ? Math.abs(a) : -Math.abs(a);
  try {
    await transactionApi.update(editForm.id, {
      amount: signed,
      type: editForm.type,
      unit: editForm.unit,
      customer_id: cfg.customer ? editForm.customerId : null,
      product_id: cfg.product ? editForm.productId : null,
      category: cfg.cat ? editForm.category || null : null,
      contract_id: LINKABLE_TYPES.includes(editForm.type) ? editForm.contractId : null,
      date: editForm.date,
      note: editForm.note,
    });
    ElMessage.success('记录已更新');
    editVisible.value = false;
    await data.refresh();
  } catch (err: any) {
    ElMessage.error('更新失败：' + err.message);
  }
}

async function del(id: number) {
  try {
    await ElMessageBox.confirm('确认删除该条记录？', '提示', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await transactionApi.remove(id);
    ElMessage.success('已删除');
    await data.refresh();
  } catch (err: any) {
    ElMessage.error('删除失败：' + err.message);
  }
}

// 最近记录
const recent = computed(() => data.transactions.slice().sort((a: any, b: any) => b.id - a.id).slice(0, 20));
const canEdit = computed(() => auth.isLoggedIn); // 后端未细粒度禁用编辑，可编辑

// 补关联合同
const relinkVisible = ref(false);
const relinkTarget = ref<any>(null);
const relinkOptions = ref<any[]>([]);
async function openRelink(row: any) {
  relinkTarget.value = row;
  const dir = row.amount > 0 ? 'sale' : 'purchase';
  const q: Record<string, any> = { direction: dir };
  if (row.customer_id) q.customer_id = row.customer_id;
  if (row.date) q.date = row.date;
  relinkOptions.value = await contractApi2.suggest(q);
  relinkVisible.value = true;
}
async function doRelink() {
  const sel = relinkOptions.value.find((c) => c._sel);
  if (!sel) return ElMessage.error('请选择一个合同');
  await transactionApi.update(relinkTarget.value.id, { contract_id: sel.id });
  ElMessage.success('已关联合同');
  relinkVisible.value = false;
  await data.refresh();
}

onMounted(loadMeta);
</script>

<template>
  <PageContainer title="收支录入" subtitle="引导式逐笔录入，自动关联客户 / 商品 / 合同">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- 录入表单 -->
      <el-card shadow="hover">
        <el-form label-position="top">
          <el-form-item label="收支方向">
            <el-radio-group :model-value="direction" @update:model-value="setDirection($event as any)">
              <el-radio-button value="expense">支出 −</el-radio-button>
              <el-radio-button value="income">收入 +</el-radio-button>
            </el-radio-group>
          </el-form-item>

          <el-form-item label="交易类型" required>
            <el-select v-model="form.type" placeholder="请选择类型" @change="onTypeChange" class="w-full">
              <el-option v-for="t in typeOptions" :key="t.name" :label="t.name" :value="t.name" />
            </el-select>
          </el-form-item>

          <el-form-item label="金额" required>
            <el-input v-model="form.amount" type="number" min="0" step="0.01" class="w-full">
              <template #prepend>{{ direction === 'income' ? '+' : '−' }}</template>
              <template #append>{{ currency.symbol }}</template>
            </el-input>
          </el-form-item>

          <el-form-item label="归属单元">
            <el-select v-model="form.unit" class="w-full">
              <el-option v-for="u in data.unitList" :key="u" :label="u" :value="u" />
            </el-select>
          </el-form-item>

          <el-form-item v-if="linkCfg.cat" :label="linkCfg.cat === 'processing' ? '加工类别（必选）' : '杂费类别（必选）'">
            <el-select v-model="form.category" class="w-full">
              <el-option v-for="i in filteredMiscItems" :key="i.id" :label="i.name" :value="i.name" />
            </el-select>
          </el-form-item>

          <el-form-item v-if="linkCfg.customer" label="客户（可选）">
            <el-select v-model="form.customerId" filterable clearable placeholder="— 不关联 —" class="w-full">
              <el-option v-for="c in data.customerOptions" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>

          <el-form-item v-if="linkCfg.product" label="商品（可选）">
            <el-select v-model="form.productId" filterable clearable placeholder="— 不关联 —" class="w-full">
              <el-option v-for="p in data.productOptions" :key="p.id" :label="p.name" :value="p.id" />
            </el-select>
          </el-form-item>

          <el-form-item v-if="needContract" label="关联合同（可选）">
            <el-select v-model="form.contractId" filterable clearable placeholder="— 不关联 —" class="w-full">
              <el-option v-for="c in contractOptions" :key="c.id" :label="c.display_name || ('#合同' + c.id)" :value="c.id" />
            </el-select>
          </el-form-item>

          <el-form-item label="日期" required>
            <el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD" class="w-full" />
          </el-form-item>

          <el-form-item label="备注">
            <el-input v-model="form.note" type="textarea" :rows="2" />
          </el-form-item>

          <el-button type="primary" size="large" class="w-full" @click="submit">录入保存</el-button>
        </el-form>
      </el-card>

      <!-- 最近记录 -->
      <el-card shadow="hover" :body-style="{ padding: '0' }">
        <template #header><span class="font-medium">最近录入记录</span></template>
        <div class="max-h-[560px] overflow-y-auto divide-y">
          <div v-for="t in recent" :key="t.id" class="flex items-center gap-3 px-4 py-3 hover:bg-bg">
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium">
                {{ t.type }}
                <span class="text-xs text-ink-sub ml-1">{{ t.unit }}</span>
                <span v-if="t.category" class="text-xs text-primary ml-1">· {{ t.category }}</span>
              </div>
              <div class="text-xs text-ink-sub mt-0.5 truncate">
                {{ t.date }}<template v-if="t.customer_name"> · {{ t.customer_name }}</template><template v-if="t.product_name"> · {{ t.product_name }}</template>
              </div>
              <div v-if="t.contract_display_name" class="text-xs text-primary mt-0.5">📑 {{ t.contract_display_name }}</div>
              <div v-else-if="LINKABLE_TYPES.includes(t.type)" class="text-xs text-warning mt-0.5">⚠ 未关联合同</div>
            </div>
            <div class="text-right font-semibold" :class="t.amount > 0 ? 'text-success' : 'text-danger'">
              {{ t.amount > 0 ? '+' : '−' }}{{ currency.fmtNum(Math.abs(t.amount)) }}
            </div>
            <div v-if="canEdit" class="flex flex-col gap-1 shrink-0">
              <el-button size="small" text type="primary" @click="openEdit(t)">编辑</el-button>
              <el-button v-if="LINKABLE_TYPES.includes(t.type) && !t.contract_display_name" size="small" text type="warning" @click="openRelink(t)">关联</el-button>
              <el-button size="small" text type="danger" @click="del(t.id)">删</el-button>
            </div>
          </div>
          <div v-if="!recent.length" class="p-8 text-center text-ink-sub">暂无记录</div>
        </div>
      </el-card>
    </div>

    <!-- 编辑弹窗 -->
    <el-dialog v-model="editVisible" title="编辑收支记录" width="460px">
      <el-form label-position="top">
        <el-form-item label="交易类型">
          <el-select v-model="editForm.type" class="w-full">
            <el-option v-for="t in expenseTypes" :key="t.name" :label="t.name" :value="t.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="金额">
          <el-input v-model="editForm.amount" type="number" min="0" step="0.01" class="w-full">
            <template #prepend>{{ editDirection === 'income' ? '+' : '−' }}</template>
            <template #append>{{ currency.symbol }}</template>
          </el-input>
        </el-form-item>
        <el-form-item label="归属单元">
          <el-select v-model="editForm.unit" class="w-full">
            <el-option v-for="u in data.unitList" :key="u" :label="u" :value="u" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="editLinkCfg.cat" :label="editLinkCfg.cat === 'processing' ? '加工类别' : '杂费类别'">
          <el-select v-model="editForm.category" class="w-full">
            <el-option v-for="i in (editLinkCfg.cat === 'misc' ? miscItems : processingItems)" :key="i.id" :label="i.name" :value="i.name" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="editLinkCfg.customer" label="客户">
          <el-select v-model="editForm.customerId" filterable clearable class="w-full">
            <el-option v-for="c in data.customerOptions" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="editLinkCfg.product" label="商品">
          <el-select v-model="editForm.productId" filterable clearable class="w-full">
            <el-option v-for="p in data.productOptions" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="LINKABLE_TYPES.includes(editForm.type)" label="关联合同">
          <el-select v-model="editForm.contractId" filterable clearable class="w-full">
            <el-option v-for="c in contractOptions" :key="c.id" :label="c.display_name || ('#合同' + c.id)" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="日期">
          <el-date-picker v-model="editForm.date" type="date" value-format="YYYY-MM-DD" class="w-full" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="editForm.note" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 补关联合同弹窗 -->
    <el-dialog v-model="relinkVisible" title="关联合同" width="420px">
      <p class="text-sm text-ink-sub mb-2">为该笔{{ relinkTarget?.amount > 0 ? '收入' : '支出' }}记录推荐以下合同，选择一个完成关联：</p>
      <div class="space-y-1 max-h-64 overflow-y-auto">
        <label v-for="c in relinkOptions" :key="c.id" class="flex items-center gap-2 p-2 rounded hover:bg-bg cursor-pointer">
          <input type="radio" :value="c.id" v-model="c._sel" />
          <span class="text-sm">{{ c.display_name }}</span>
        </label>
        <div v-if="!relinkOptions.length" class="text-center text-ink-sub py-4">暂无候选合同，请先在「合同管理」创建对应合同</div>
      </div>
      <template #footer>
        <el-button @click="relinkVisible = false">取消</el-button>
        <el-button type="primary" @click="doRelink">关联</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
