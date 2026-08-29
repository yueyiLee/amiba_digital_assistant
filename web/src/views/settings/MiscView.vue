<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { expenseItemApi2 } from '@/api/modules';
import PageContainer from '@/components/PageContainer.vue';

const items = ref<any[]>([]);
const editVisible = ref(false);
const isNew = ref(true);
const form = reactive({ id: 0, name: '', kind: 'misc' });
const kinds = [
  { value: 'misc', label: '杂费支出' },
  { value: 'processing', label: '委托加工' },
];

async function load() {
  items.value = await expenseItemApi2.list() as any[];
}
function openNew() {
  isNew.value = true;
  Object.assign(form, { id: 0, name: '', kind: 'misc' });
  editVisible.value = true;
}
function openEdit(row: any) {
  isNew.value = false;
  Object.assign(form, { id: row.id, name: row.name, kind: row.kind || 'misc' });
  editVisible.value = true;
}
async function save() {
  if (!form.name) return ElMessage.error('名称必填');
  try {
    if (isNew.value) await expenseItemApi2.create({ name: form.name, kind: form.kind });
    else await expenseItemApi2.update(form.id, { name: form.name });
    ElMessage.success('已保存');
    editVisible.value = false;
    await load();
  } catch (e: any) {
    ElMessage.error('保存失败：' + e.message);
  }
}
async function del(id: number) {
  try {
    await expenseItemApi2.remove(id);
    ElMessage.success('已删除');
    await load();
  } catch (e: any) {
    ElMessage.error('删除失败：' + e.message);
  }
}
onMounted(load);
</script>

<template>
  <PageContainer title="杂费支出项" subtitle="管理「杂费支出」「委托加工」的明细类别">
    <template #actions><el-button type="primary" @click="openNew">新增类别</el-button></template>
    <el-card shadow="hover">
      <el-table :data="items" stripe border>
        <el-table-column label="类别" width="140">
          <template #default="{ row }">{{ kinds.find((k) => k.value === (row.kind || 'misc'))?.label || '杂费支出' }}</template>
        </el-table-column>
        <el-table-column prop="name" label="名称" min-width="180" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button size="small" text type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" text type="danger" @click="del(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="editVisible" :title="isNew ? '新增类别' : '编辑类别'" width="420px">
      <el-form label-position="top">
        <el-form-item label="类别">
          <el-select v-model="form.kind" class="w-full">
            <el-option v-for="k in kinds" :key="k.value" :label="k.label" :value="k.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="名称" required><el-input v-model="form.name" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </PageContainer>
</template>
