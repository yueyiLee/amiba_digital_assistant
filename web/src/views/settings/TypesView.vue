<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { expenseTypeApi2 } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const list = ref<any[]>([]);
const editVisible = ref(false);
const isNew = ref(true);
const form = reactive({
  id: 0, name: '', direction: 'expense',
  link_customer: false, link_product: false, link_cat: '',
});

async function load() {
  list.value = await expenseTypeApi2.list() as any[];
}
function openNew() {
  isNew.value = true;
  Object.assign(form, { id: 0, name: '', direction: 'expense', link_customer: false, link_product: false, link_cat: '' });
  editVisible.value = true;
}
function openEdit(row: any) {
  isNew.value = false;
  Object.assign(form, { id: row.id, name: row.name, direction: row.direction || 'expense', link_customer: !!row.link_customer, link_product: !!row.link_product, link_cat: row.link_cat || '' });
  editVisible.value = true;
}
async function save() {
  if (!form.name) return ElMessage.error('类型名称必填');
  try {
    const payload = {
      name: form.name,
      direction: form.direction,
      link_customer: form.link_customer,
      link_product: form.link_product,
      link_cat: form.link_cat || null,
      enabled: true,
    };
    if (isNew.value) await expenseTypeApi2.create(payload);
    else await expenseTypeApi2.update(form.id, payload);
    ElMessage.success('已保存');
    editVisible.value = false;
    await load();
  } catch (e: any) {
    ElMessage.error('保存失败：' + e.message);
  }
}
async function del(id: number) {
  try {
    await expenseTypeApi2.remove(id);
    ElMessage.success('已删除');
    await load();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
onMounted(load);
</script>

<template>
  <PageContainer title="收支类型" subtitle="维护收支交易类型与关联规则">
    <template #actions><el-button type="primary" @click="openNew">新增类型</el-button></template>
    <el-card shadow="hover">
      <el-table :data="list" stripe border>
        <el-table-column prop="name" label="类型" min-width="140" />
        <el-table-column label="方向" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="row.direction === 'income' ? 'success' : 'danger'">{{ row.direction === 'income' ? '收入' : '支出' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="关联客户" width="90"><template #default="{ row }"><el-tag v-if="row.link_customer" size="small" type="info">是</el-tag><span v-else>—</span></template></el-table-column>
        <el-table-column label="关联商品" width="90"><template #default="{ row }"><el-tag v-if="row.link_product" size="small" type="info">是</el-tag><span v-else>—</span></template></el-table-column>
        <el-table-column label="杂费类别" width="110"><template #default="{ row }">{{ row.link_cat === 'misc' ? '杂费' : row.link_cat === 'processing' ? '加工' : '—' }}</template></el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" :title="isNew ? '新增类型' : '编辑类型'" width="460px">
      <el-form label-position="top">
        <el-form-item label="类型名称" required><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="方向">
          <el-radio-group v-model="form.direction">
            <el-radio-button value="expense">支出</el-radio-button>
            <el-radio-button value="income">收入</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="关联规则">
          <div class="flex flex-wrap gap-4">
            <el-checkbox v-model="form.link_customer">关联客户</el-checkbox>
            <el-checkbox v-model="form.link_product">关联商品</el-checkbox>
            <el-select v-model="form.link_cat" placeholder="杂费类别" clearable class="w-32">
              <el-option label="杂费支出" value="misc" />
              <el-option label="委托加工" value="processing" />
            </el-select>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
