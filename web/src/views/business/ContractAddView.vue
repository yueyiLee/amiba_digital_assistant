<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { ElMessage } from 'element-plus';
import { useDataStore } from '@/stores/data';
import { useCurrencyStore } from '@/stores/currency';
import { contractApi } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const data = useDataStore();
const currency = useCurrencyStore();

const form = reactive({
  customer_id: null as number | null,
  date: new Date().toISOString().slice(0, 10),
  direction: 'sale',
  status: 'active',
  start_date: '',
  end_date: '',
  note: '',
});
const items = ref<{ product_id: number | null; quantity: number | null; actual_price: number | null }[]>([]);
const services = ref<{ service_name: string; amount: number | null }[]>([]);

const total = computed(() =>
  items.value.reduce((s, i) => s + (i.quantity || 0) * (i.actual_price || 0), 0) +
  services.value.reduce((s, x) => s + (x.amount || 0), 0),
);

function addItem() { items.value.push({ product_id: null, quantity: null, actual_price: null }); }
function delItem(i: number) { items.value.splice(i, 1); }
function addSvc() { services.value.push({ service_name: '', amount: null }); }
function delSvc(i: number) { services.value.splice(i, 1); }

const loading = ref(false);
async function submit() {
  if (!form.customer_id) return ElMessage.error('请选择客户');
  if (!form.date) return ElMessage.error('请选择日期');
  loading.value = true;
  try {
    await contractApi.create({
      customer_id: form.customer_id,
      date: form.date,
      direction: form.direction,
      status: form.status,
      start_date: form.start_date || undefined,
      end_date: form.end_date || undefined,
      note: form.note,
      items: items.value.filter((i) => i.product_id).map((i) => ({ product_id: i.product_id, quantity: i.quantity, actual_price: i.actual_price })),
      services: services.value.filter((s) => s.service_name || s.amount).map((s) => ({ service_name: s.service_name, amount: s.amount })),
    });
    ElMessage.success('合同已创建');
    form.customer_id = null; form.note = ''; items.value = []; services.value = [];
  } catch (e: any) {
    ElMessage.error('创建失败：' + e.message);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <PageContainer title="新增合同" subtitle="支持商品明细与服务费行">
    <el-card shadow="hover" class="max-w-4xl">
      <el-form label-position="top">
        <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
          <el-form-item label="客户" required>
            <el-select v-model="form.customer_id" filterable class="w-full">
              <el-option v-for="c in data.customerOptions" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="日期" required>
            <el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD" class="w-full" />
          </el-form-item>
          <el-form-item label="类型">
            <el-select v-model="form.direction" class="w-full">
              <el-option label="销售合同" value="sale" />
              <el-option label="采购合同" value="purchase" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="form.status" class="w-full">
              <el-option label="履行中" value="active" />
              <el-option label="已完结" value="done" />
              <el-option label="已暂停" value="paused" />
            </el-select>
          </el-form-item>
          <el-form-item label="起期"><el-date-picker v-model="form.start_date" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
          <el-form-item label="止期"><el-date-picker v-model="form.end_date" type="date" value-format="YYYY-MM-DD" class="w-full" /></el-form-item>
        </div>

        <el-divider>商品明细</el-divider>
        <div v-for="(it, i) in items" :key="i" class="flex items-end gap-2 mb-2">
          <el-select v-model="it.product_id" filterable placeholder="商品" class="flex-1">
            <el-option v-for="p in data.productOptions" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
          <el-input v-model.number="it.quantity" type="number" placeholder="数量" class="w-28" />
          <el-input v-model.number="it.actual_price" type="number" placeholder="单价" class="w-28" />
          <el-button text type="danger" @click="delItem(i)">删</el-button>
        </div>
        <el-button text type="primary" @click="addItem">+ 添加商品行</el-button>

        <el-divider>服务费</el-divider>
        <div v-for="(s, i) in services" :key="i" class="flex items-end gap-2 mb-2">
          <el-input v-model="s.service_name" placeholder="服务名称" class="flex-1" />
          <el-input v-model.number="s.amount" type="number" placeholder="金额" class="w-32" />
          <el-button text type="danger" @click="delSvc(i)">删</el-button>
        </div>
        <el-button text type="primary" @click="addSvc">+ 添加服务费</el-button>

        <el-divider />
        <div class="flex items-center justify-between">
          <span class="text-base font-medium">合同金额：<b class="text-primary">{{ currency.fmtNum(total) }}</b></span>
          <el-button type="primary" size="large" :loading="loading" @click="submit">创建合同</el-button>
        </div>
      </el-form>
    </el-card>
  </PageContainer>
</template>
