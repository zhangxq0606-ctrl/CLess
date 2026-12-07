<template>
  <scroll-view class="sub-scroll" scroll-y>
    <view class="sub-body">
      <view class="field-line">
        <text class="field-lbl">API Key</text>
        <input class="sv-line-inp" password :value="aiForm.apiKey" @input="aiForm.apiKey = $event.detail.value" placeholder="sk-..." />
      </view>
      <view class="field-line">
        <text class="field-lbl">接口地址</text>
        <input class="sv-line-inp" :value="aiForm.apiBase" @input="aiForm.apiBase = $event.detail.value" placeholder="https://api.deepseek.com" />
      </view>
      <view class="field-line nb">
        <text class="field-lbl">模型名称</text>
        <input class="sv-line-inp" :value="aiForm.model" @input="aiForm.model = $event.detail.value" placeholder="deepseek-chat" />
      </view>
      <view class="ai-privacy-note">
        <text class="ai-privacy-txt">隐私说明：AI 调用会把课表上下文发送到您自配的模型服务商，请使用您信任的服务；不配置 AI 时全部功能离线可用，课表数据始终只存本机。</text>
      </view>
      <view class="row-actions">
        <button class="btn ghost flex1" @click="saveAiCfg">保存</button>
        <button class="btn primary flex1" :disabled="testingAi" @click="runAiTest">{{ testingAi ? "测试中" : "测试连接" }}</button>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { ref } from "vue";
import { useScheduleStore } from "../../composables/timetable.js";
import { testAiConnection } from "../../composables/ai.js";

const store = useScheduleStore();
const { settings } = store;

const testingAi = ref(false);
const aiForm = ref({
  apiKey: settings.value.aiConfig?.apiKey || "",
  apiBase: settings.value.aiConfig?.apiBase || "https://api.deepseek.com",
  model: settings.value.aiConfig?.model || "deepseek-chat",
});

function saveAiCfg() {
  store.updateSettings({
    aiConfig: {
      apiKey: aiForm.value.apiKey.trim(),
      apiBase: aiForm.value.apiBase.trim() || "https://api.deepseek.com",
      model: aiForm.value.model.trim() || "deepseek-chat",
    },
  });
  uni.showToast({ title: "已保存", icon: "success" });
}

async function runAiTest() {
  saveAiCfg();
  testingAi.value = true;
  try {
    await testAiConnection(aiForm.value);
    uni.showToast({ title: "连接成功 ✓", icon: "success" });
  } catch (e) {
    uni.showModal({ title: "连接失败", content: String(e.message || e).slice(0, 200), showCancel: false });
  } finally {
    testingAi.value = false;
  }
}
</script>

<style>
.field-line {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid var(--kb-border);
}
.field-line.nb { border-bottom: none; }
.field-lbl { font-size: 22rpx; color: var(--kb-text-muted); font-weight: 600; }
.sv-line-inp {
  height: 62rpx;
  line-height: 62rpx;
  font-size: 28rpx;
  color: var(--kb-text-main);
}
.row-actions { display: flex; gap: 14rpx; margin-top: 20rpx; }
.ai-privacy-note {
  margin-top: 24rpx;
  padding: 18rpx 22rpx;
  border-radius: 16rpx;
  background: var(--kb-card-border);
}
.ai-privacy-txt { font-size: 22rpx; line-height: 1.6; color: var(--kb-text-muted); }
</style>
