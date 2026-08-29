<script setup lang="ts">
import { ref, nextTick, watch } from 'vue';
import { marked } from 'marked';
import { ElMessage } from 'element-plus';
import { Close, Delete, Promotion } from '@element-plus/icons-vue';

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>();

interface Msg { role: 'user' | 'assistant'; content: string; html?: string; streaming?: boolean }
interface ToolStatus { name: string; done?: boolean; error?: boolean; message?: string }

const messages = ref<Msg[]>([]);
const toolStatuses = ref<ToolStatus[]>([]);
const input = ref('');
const isStreaming = ref(false);
const bodyRef = ref<HTMLElement>();
let abortController: AbortController | null = null;

const quickActions = [
  { prompt: '这个月的经营情况怎么样？', label: '📊 本月经营概况' },
  { prompt: '帮我查看所有客户列表', label: '👥 查看客户' },
  { prompt: '本月有哪些支出？按类型汇总', label: '💰 支出汇总' },
  { prompt: '哪些客户还有应收款？', label: '📋 应收账款' },
  { prompt: '帮我看看库存情况', label: '📦 库存查询' },
  { prompt: '本月员工工时和工资是多少？', label: '👤 工时工资' },
];

function close() {
  emit('update:modelValue', false);
}
function clearChat() {
  messages.value = [];
  toolStatuses.value = [];
}

async function scrollToBottom() {
  await nextTick();
  if (bodyRef.value) bodyRef.value.scrollTop = bodyRef.value.scrollHeight;
}

function renderMarkdown(text: string): string {
  try {
    return marked.parse(text, { breaks: true }) as string;
  } catch {
    return text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
  }
}

async function send(text?: string) {
  const content = (text ?? input.value).trim();
  if (!content || isStreaming.value) return;

  messages.value.push({ role: 'user', content });
  input.value = '';
  isStreaming.value = true;
  const botMsg: Msg = { role: 'assistant', content: '', html: '', streaming: true };
  messages.value.push(botMsg);
  toolStatuses.value = [];
  await scrollToBottom();

  const history = messages.value
    .filter((m) => m.role !== 'assistant' || m.content)
    .map((m) => ({ role: m.role, content: m.content }));

  try {
    abortController = new AbortController();
    const token = localStorage.getItem('amoeba_token') || '';
    const resp = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ messages: history }),
      signal: abortController.signal,
    });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({ error: '请求失败' }));
      throw new Error(errData.error || `请求失败 (${resp.status})`);
    }
    const reader = resp.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      let currentEvent: string | null = null;
      for (const line of lines) {
        if (line.startsWith('event: ')) currentEvent = line.slice(7).trim();
        else if (line.startsWith('data: ')) {
          const dataStr = line.slice(6);
          try {
            const data = JSON.parse(dataStr);
            if (currentEvent === 'text' && data.text) {
              full += data.text;
              botMsg.content = full;
              botMsg.html = renderMarkdown(full);
              await scrollToBottom();
            } else if (currentEvent === 'tool_start' && data.name) {
              toolStatuses.value.push({ name: data.name });
            } else if (currentEvent === 'tool_end') {
              const el = toolStatuses.value.find((t) => t.name === data.name && !t.done && !t.error);
              if (el) { el.done = data.success; el.error = !data.success; el.message = data.message; }
            } else if (currentEvent === 'error') {
              botMsg.html = (botMsg.html || '') + `<div style="color:#ff4d4f;">⚠ ${data.message}</div>`;
            }
          } catch { /* ignore */ }
          currentEvent = null;
        }
      }
    }
    botMsg.streaming = false;
  } catch (err: any) {
    if (err.name === 'AbortError') {
      botMsg.content = '已取消';
      botMsg.html = '<em style="color:#999;">已取消</em>';
    } else {
      ElMessage.error(err.message || '对话失败');
      botMsg.html = `<span style="color:#ff4d4f;">⚠ ${err.message}</span>`;
    }
    botMsg.streaming = false;
  } finally {
    isStreaming.value = false;
    abortController = null;
  }
}

function cancel() {
  abortController?.abort();
}

watch(() => props.modelValue, (v) => { if (v) scrollToBottom(); });
</script>

<template>
  <transition name="slide">
    <div
      v-if="modelValue"
      class="fixed top-0 right-0 h-full w-[400px] bg-white shadow-2xl flex flex-col z-50"
    >
      <div class="h-14 flex items-center justify-between px-4 border-b bg-gradient-to-r from-[#1677FF] to-[#13C2C2] text-white">
        <span class="font-medium">AI 经营助手</span>
        <div class="flex items-center gap-1">
          <el-button text class="!text-white" :icon="Delete" @click="clearChat">清空</el-button>
          <el-button text class="!text-white" :icon="Close" @click="close">关闭</el-button>
        </div>
      </div>

      <div ref="bodyRef" class="flex-1 overflow-y-auto p-4 space-y-3 bg-bg">
        <div v-if="messages.length === 0" class="text-center text-ink-sub mt-8">
          <p class="mb-4">你好！我是 AI 经营助手，可以帮你查询数据、录入记录、分析经营状况。</p>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="q in quickActions"
              :key="q.prompt"
              class="text-sm px-3 py-2 rounded-lg border border-primary/30 bg-white hover:bg-primary/5 text-primary transition cursor-pointer"
              @click="send(q.prompt)"
            >
              {{ q.label }}
            </button>
          </div>
        </div>

        <div v-for="(m, i) in messages" :key="i" class="flex gap-2" :class="m.role === 'user' ? 'justify-end' : 'justify-start'">
          <div
            class="max-w-[80%] px-3 py-2 rounded-xl text-sm leading-relaxed"
            :class="m.role === 'user' ? 'bg-primary text-white rounded-tr-sm' : 'bg-white shadow-card rounded-tl-sm'"
            v-html="m.role === 'assistant' ? (m.html || '...') : m.content"
          ></div>
        </div>

        <div v-if="toolStatuses.length" class="space-y-1">
          <div
            v-for="(t, i) in toolStatuses"
            :key="i"
            class="flex items-center gap-2 text-xs px-2 py-1 rounded"
            :class="t.error ? 'text-danger bg-danger/5' : t.done ? 'text-success bg-success/5' : 'text-ink-sub bg-white'"
          >
            <span v-if="!t.done" class="inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"></span>
            <span v-else>{{ t.error ? '✕' : '✓' }}</span>
            <span>{{ t.error ? t.message || '操作失败' : t.done ? (t.message || '操作成功') : '正在执行：' + t.name + '...' }}</span>
          </div>
        </div>
      </div>

      <div class="p-3 border-t bg-white flex items-end gap-2">
        <el-input
          v-model="input"
          type="textarea"
          :rows="2"
          resize="none"
          placeholder="输入消息，Enter 发送，Shift+Enter 换行"
          @keydown.enter.exact.prevent="send()"
        />
        <el-button v-if="!isStreaming" type="primary" :icon="Promotion" circle @click="send()" />
        <el-button v-else type="danger" circle @click="cancel">停</el-button>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.slide-enter-active, .slide-leave-active { transition: transform 0.3s ease; }
.slide-enter-from, .slide-leave-to { transform: translateX(100%); }
</style>
