import { mobileFontFamilies } from "../../theme/typography";
import { VisualPendingSection } from "../../components/mobile/VisualPendingSection";
import { BrandHeader } from "../../components/mobile/BrandHeader";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  Platform,
  Pressable,
  Text,
  View,
  type TextStyle,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { randomUUID } from "expo-crypto";
import { ApiError, type components } from "@intellideploy/api-client";
import { authAPI, phase1Api } from "../../services/api";
import {sameContent} from "../../services/scopedContentStore";
import {draftBuffer} from "../../services/draftBuffer";
import { refreshOnJobRevision, subscribeJob } from "../../services/jobPolling";
import {
  clearDraft,
  readDraft,
  saveDraft,
} from "../../services/workspaceStorage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChatComposer } from "../../components/mobile/ChatComposer";
import { ActualReplyText } from "../../components/mobile/ActualReplyText";
import {
  latestAssistantForDisplay,
  needsDetailedReplyLayout,
  splitReplyLines,
} from "../../features/chatbot/replyLayout";
import { MiboStage, JobProgress } from "../../components/mobile";
import { miboRenderEvidence } from "../../design/miboRenderEvidence";
import {
  ChatbotPage,
  viewStyles as styles,
} from "../../features/chatbot/CreateWorkspaceView";
import { AppConversationView } from "../../features/chatbot/AppConversationView";
import { getJobVisualState } from "../../features/chatbot/jobVisualState";
import DeliveryCard from "../../components/DeliveryCard";
import InstanceControls from "../../components/InstanceControls";
import PublicationSettings from "../../components/PublicationSettings";

type ReplyPanel =
  | typeof miboRenderEvidence.replyPanel
  | typeof miboRenderEvidence.successReplyPanel;
type ReplyStyle =
  | typeof miboRenderEvidence.replyStyles.detailed
  | typeof miboRenderEvidence.replyStyles.short;
type ShortReplyLayout =
  | typeof miboRenderEvidence.shortReplyLayout
  | typeof miboRenderEvidence.lateShortReplyLayout;

function LatestReply({
  content,
  detailed,
  panel,
  replyStyle,
  shortLayout,
  lateShort,
}: {
  content: string;
  detailed: boolean;
  panel: ReplyPanel;
  replyStyle: ReplyStyle;
  shortLayout: ShortReplyLayout;
  lateShort: boolean;
}) {
  return (
    <View
      accessibilityLabel="Mibo 最新回复"
      style={[
        { alignSelf: "center", width: 283, maxWidth: "100%" },
        detailed
          ? {
              borderRadius: panel.cornerRadius,
              backgroundColor: panel.backgroundColor,
              paddingLeft: panel.textPosition.m02,
              paddingRight:
                panel.size.x - panel.textPosition.m02 - panel.textSize.x,
              paddingVertical: panel.textPosition.m12,
              minHeight: panel.size.y,
              marginTop: panel.offsetY,
              shadowColor: "#897AB9",
              shadowOffset: {
                width: panel.shadow.offset.x,
                height: panel.shadow.offset.y,
              },
              shadowOpacity: panel.shadow.color.a,
              shadowRadius: panel.shadow.radius,
            }
          : {
              marginTop: lateShort
                ? miboRenderEvidence.lateShortReplyLayout.offsetY
                : 0,
            },
      ]}
    >
      <Text
        style={{
          fontFamily: mobileFontFamilies.pingFang,
          fontSize: 10,
          lineHeight: 14,
          color: "#7F80A1",
          marginBottom: detailed ? 0 : 7,
          textAlign: detailed ? "left" : "center",
          ...(detailed
            ? {
                position: "absolute" as const,
                left: panel.textPosition.m02,
                top: -20,
              }
            : {}),
        }}
      >
        Mibo 最新回复
      </Text>
      {detailed ? (
        <ActualReplyText
          testID="latest-assistant-reply"
          content={content}
          style={{
            width: panel.textSize.x,
            transform:
              Platform.OS === "web"
                ? [{ translateY: replyStyle.lineBaselines[0] - 14 }]
                : undefined,
            fontFamily: mobileFontFamilies.pingFang,
            fontSize: replyStyle.fontSize,
            lineHeight: replyStyle.lineHeight,
            color: replyStyle.textColor,
          }}
        />
      ) : (
        <View
          testID="latest-assistant-reply"
          accessibilityLabel={content}
          style={{ marginLeft: shortLayout.textOriginX - (375 - 283) / 2 }}
        >
          {splitReplyLines(content).map((line, index) => (
            <Text
              key={index}
              testID={`assistant-reply-line-${index}`}
              style={{
                fontFamily: mobileFontFamilies.pingFang,
                fontSize: replyStyle.fontSize,
                lineHeight: replyStyle.lineHeight,
                color: replyStyle.textColor,
                minHeight: replyStyle.lineHeight,
                marginTop: index
                  ? shortLayout.lineOffsets[index] -
                    shortLayout.lineOffsets[index - 1] -
                    replyStyle.lineHeight
                  : 0,
              }}
            >
              {line.content}
              <Text
                style={
                  Platform.OS === "web"
                    ? ({ whiteSpace: "normal" } as unknown as TextStyle)
                    : undefined
                }
              >
                {line.separator}
              </Text>
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export default function AppDetailScreen({ appId }: { appId: string }) {
  return <ScopedAppDetail key={appId} appId={appId} />;
}

function ScopedAppDetail({ appId }: { appId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [conversationExpanded, setConversationExpanded] = useState(false);
  const [phasesExpanded, setPhasesExpanded] = useState(false);
  const [managementOpen, setManagementOpen] = useState(false);
  const [app, setAppValue] = useState<components["schemas"]["AppDetail"] | null>(
    null,
  );
  const setApp = useCallback((value: components["schemas"]["AppDetail"] | null) => {
    setAppValue(previous => sameContent(previous, value) ? previous : value);
  }, []);
  const [content, setContent] = useState("");
  const [draftKey, setDraftKey] = useState("");
  const [focused, setFocused] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const [error, setError] = useState("");
  const [networkError, setNetworkError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(false);
  const focusScope = useRef<symbol | null>(null);
  const currentDraftKey = useRef('');
  const latestInput = useRef({content: '', revision: 0});
  const job = app?.active_job ?? app?.latest_job;
  const jobState = getJobVisualState(job ?? null);
  const latestAssistant = app
    ? latestAssistantForDisplay(app.conversation, job?.question)
    : null;
  const hasDetailedReply = Boolean(
    latestAssistant && needsDetailedReplyLayout(latestAssistant.content),
  );
  const lateShortReply =
    jobState.kind === "validating" || jobState.kind === "deploying";
  const shortReplyLayout = lateShortReply
    ? miboRenderEvidence.lateShortReplyLayout
    : miboRenderEvidence.shortReplyLayout;
  const replyPanel =
    jobState.kind === "succeeded"
      ? miboRenderEvidence.successReplyPanel
      : miboRenderEvidence.replyPanel;
  const replyStyle = hasDetailedReply
    ? miboRenderEvidence.replyStyles.detailed
    : miboRenderEvidence.replyStyles.short;
  const login = useCallback(
    () =>
      router.replace({
        pathname: "/login",
        params: { next: `/app-detail/${appId}` },
      }),
    [appId, router],
  );
  const reload = useCallback(async () => {
    const scope = focusScope.current;
    if (!scope) return;
    const detail = await phase1Api.getApp(appId);
    if (mounted.current && scope === focusScope.current) setApp(detail);
  }, [appId, setApp]);
  const restore = useCallback(
    async (signal?: AbortSignal) => {
      const scope = focusScope.current;
      try {
        const token = await authAPI.getToken();
        if (!token || !mounted.current || signal?.aborted || scope !== focusScope.current) return;
        const user = (await authAPI.getMe()).data;
        if (token !== await authAPI.getToken() || !mounted.current || signal?.aborted || scope !== focusScope.current) return;
        const key = `intellideploy:${user.id}:message:${appId}`;
        await draftBuffer.dispose(key);
        if (!mounted.current || signal?.aborted || scope !== focusScope.current) return;
        const [detail, draft] = await Promise.all([
          phase1Api.getApp(appId, signal),
          readDraft(key),
        ]);
        if (token !== await authAPI.getToken() || !mounted.current || signal?.aborted || scope !== focusScope.current) return;
        setApp(detail);
        currentDraftKey.current = key;
        latestInput.current = {content: draft?.content ?? '', revision: 0};
        setContent(draft?.content ?? "");
        setDraftKey(key);
        setError("");
        await AsyncStorage.setItem(`intellideploy:${user.id}:last-app`, appId);
      } catch (exc) {
        if (!mounted.current || signal?.aborted || scope !== focusScope.current) return;
        if (exc instanceof ApiError && exc.status === 401) login();
        else setError(exc instanceof Error ? exc.message : "无法读取应用");
      }
    },
    [appId, login, setApp],
  );
  const retryLoad = useCallback(() => {
    setError("");
    void restore();
  }, [restore]);

  useFocusEffect(
    useCallback(() => {
      const scope = Symbol();
      focusScope.current = scope;
      mounted.current = true;
      setFocused(true);
      // Keep the last same-session detail and draft visible while focus refreshes.
      setDraftKey("");
      setError("");
      setNetworkError("");
      setBusy(submitting.current);
      const controller = new AbortController();
      void restore(controller.signal);
      return () => {
        mounted.current = false;
        focusScope.current = null;
        setFocused(false);
        controller.abort();
        const key = currentDraftKey.current; currentDraftKey.current = '';
        if (key) void draftBuffer.dispose(key).catch(() => {});
      };
    }, [restore]),
  );

  useEffect(() => {
    const unsubscribe = authAPI.subscribe(() => {
      focusScope.current = mounted.current ? Symbol() : null;
      const key = currentDraftKey.current; currentDraftKey.current = '';
      latestInput.current = {content: '', revision: 0};
      setApp(null); setDraftKey(''); setContent(''); setError(''); setNetworkError('');
      setConversationExpanded(false); setPhasesExpanded(false); setManagementOpen(false);
      setEpoch(value => value + 1);
      if (key) void draftBuffer.dispose(key).catch(() => {});
      if (mounted.current) void restore();
    });
    const listener = AppState.addEventListener('change', state => {
      const key = currentDraftKey.current, scope = focusScope.current;
      if (state !== 'active' && key) void draftBuffer.dispose(key).catch(() => {
        if (mounted.current && scope === focusScope.current) setError('草稿未能保存，请稍后重试');
      });
    });
    return () => {unsubscribe(); listener.remove();};
  }, [restore, setApp]);

  useEffect(() => {
    if (!focused || !draftKey || !job) return;
    const scope = focusScope.current;
    const refresh = refreshOnJobRevision(job, async (_snapshot, signal) => {
      if (scope !== focusScope.current) return;
      const detail = await phase1Api.getApp(appId, signal);
      if (mounted.current && !signal.aborted && scope === focusScope.current) setApp(detail);
    });
    return subscribeJob(
      job.id,
      async (snapshot, signal) => {
        if (scope !== focusScope.current) return;
        await refresh(snapshot, signal);
        if (!signal.aborted && scope === focusScope.current) setNetworkError("");
      },
      {
        readJob: phase1Api.getJob,
        appState: AppState,
        onUnauthorized: () => {if (scope === focusScope.current) login();},
        onError: () => {if (scope === focusScope.current) setNetworkError("网络连接暂时中断，正在重试。任务进度仍保存在平台。");},
      },
    );
  }, [focused, draftKey, job?.id, appId, login, epoch, setApp]);

  async function rereadAfterConflict(scope: symbol | null) {
    setEpoch((value) => value + 1);
    try {
      const detail = await phase1Api.getApp(appId);
      if (scope === focusScope.current) setApp(detail);
    } catch (readError) {
      if (
        scope === focusScope.current &&
        readError instanceof ApiError &&
        readError.status === 401
      )
        login();
    }
  }

  async function send() {
    if (
      inputScope !== focusScope.current ||
      submitting.current ||
      !jobState.canCompose ||
      !currentDraftKey.current ||
      !latestInput.current.content.trim()
    )
      return;
    const scope = focusScope.current, key = currentDraftKey.current;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const draft = await draftBuffer.flush(key);
      if (scope !== focusScope.current || key !== currentDraftKey.current) return;
      const revision = latestInput.current.revision;
      await phase1Api.sendMessage(appId, draft.content, draft.operationId);
      await clearDraft(key, draft.operationId);
      if (scope === focusScope.current) {
        if (latestInput.current.revision === revision) {
          await draftBuffer.dispose(key);
          if (scope === focusScope.current && latestInput.current.revision === revision) {
            latestInput.current = {content: '', revision}; setContent('');
          }
        }
        setEpoch((value) => value + 1);
        const detail = await phase1Api.getApp(appId);
        if (scope === focusScope.current) setApp(detail);
      }
    } catch (exc) {
      if (scope !== focusScope.current) return;
      if (exc instanceof ApiError && exc.status === 401) login();
      else {
        setError(
          exc instanceof Error ? exc.message : "暂时无法发送，请稍后重试",
        );
        if (exc instanceof ApiError && [402, 409].includes(exc.status))
          await rereadAfterConflict(scope);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function action(kind: "resume" | "cancel") {
    if (!job || submitting.current) return;
    const scope = focusScope.current;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const key = `intellideploy:action:${appId}:${job.id}:${kind}`;
      const draft =
        (await readDraft(key)) ?? (await saveDraft(key, randomUUID()));
      if (kind === "resume")
        await phase1Api.resumeJob(job.id, draft.operationId);
      else await phase1Api.cancelJob(job.id, draft.operationId);
      await clearDraft(key, draft.operationId);
      if (scope === focusScope.current) {
        setEpoch((value) => value + 1);
        const detail = await phase1Api.getApp(appId);
        if (scope === focusScope.current) setApp(detail);
      }
    } catch (exc) {
      if (scope !== focusScope.current) return;
      if (exc instanceof ApiError && exc.status === 401) login();
      else {
        setError(exc instanceof Error ? exc.message : "操作暂时未完成");
        if (exc instanceof ApiError && [402, 409].includes(exc.status))
          await rereadAfterConflict(scope);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const inputScope = focusScope.current;
  const changeContent = (value: string) => {
    if (inputScope !== focusScope.current || !draftKey || draftKey !== currentDraftKey.current) return;
    latestInput.current = {content: value, revision: latestInput.current.revision + 1};
    setContent(value);
    const key = currentDraftKey.current, scope = focusScope.current;
    if (key) draftBuffer.update(key, value, () => {
      if (scope === focusScope.current && mounted.current) setError('草稿未能保存，请稍后重试');
    });
  };
  async function leave(navigate: () => void) {
    const key = currentDraftKey.current, scope = focusScope.current;
    try {if (key) await draftBuffer.dispose(key); if (scope === focusScope.current) navigate();}
    catch {if (scope === focusScope.current) setError('草稿未能保存，请稍后重试');}
  }
  const openBilling = () =>
    app && void leave(() => router.push({ pathname: "/billing", params: { appId: app.id } }));
  const latestReply = latestAssistant ? (
    <LatestReply
      content={latestAssistant.content}
      detailed={hasDetailedReply}
      panel={replyPanel}
      replyStyle={replyStyle}
      shortLayout={shortReplyLayout}
      lateShort={lateShortReply}
    />
  ) : undefined;
  return (
    <ChatbotPage
      detailActions={
        app
          ? [
              {
                id: "conversation-toggle",
                label: "需求与调整",
                expanded: conversationExpanded,
                onPress: () => setConversationExpanded((value) => !value),
              },
              {
                id: "job-phases-toggle",
                label: "查看任务阶段",
                expanded: phasesExpanded,
                onPress: () => setPhasesExpanded((value) => !value),
              },
              {
                id: "delivery-management-toggle",
                label: "交付与管理",
                expanded: managementOpen,
                onPress: () => setManagementOpen((value) => !value),
              },
            ]
          : undefined
      }
      insets={insets}
      onBack={() => {void leave(() => router.back());}}
      onProducts={() => {void leave(() => router.push("/app-gallery"));}}
      onBilling={openBilling}
      footer={
        app ? (
          <ChatComposer
            value={content}
            editable={Boolean(draftKey)}
            busy={busy}
            canSubmit={jobState.canCompose}
            onChangeText={changeContent}
            onSubmit={() => {
              void send();
            }}
          />
        ) : undefined
      }
    >
      {!app && !error && <Text style={styles.caption}>正在读取应用…</Text>}
      {Boolean(error) && (
        <>
          <Text
            testID="workspace-error"
            accessibilityRole="alert"
            style={styles.error}
          >
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={retryLoad}
            style={styles.products}
            testID="retry-app-detail"
          >
            <Text style={styles.caption}>重试读取</Text>
          </Pressable>
        </>
      )}
      {Boolean(networkError) && (
        <Text
          testID="network-retry"
          accessibilityRole="alert"
          style={styles.error}
        >
          {networkError}
        </Text>
      )}
      {app && (
        <>
          <MiboStage
            hasDetails={hasDetailedReply}
            snapshotKey={job ? `${job.status}:${job.phase}` : "none"}
            titleTestID="job-status"
            state={jobState}
            question={job?.question}
            errorMessage={job?.error?.message}
            reply={latestReply}
          />
          {phasesExpanded && (
            <JobProgress
              state={jobState}
              compact
              showToggle={false}
              expanded
              onToggle={() => setPhasesExpanded((value) => !value)}
            />
          )}
          <AppConversationView
            compact
            showToggle={false}
            showManagementActions={managementOpen}
            expanded={conversationExpanded}
            onToggle={() => setConversationExpanded((value) => !value)}
            showComposer={false}
            app={app}
            jobState={jobState}
            conversation={app.conversation}
            content={content}
            editable={Boolean(draftKey)}
            busy={busy}
            onChangeContent={changeContent}
            onSend={() => {
              void send();
            }}
            onRefresh={() => setEpoch((value) => value + 1)}
            onResume={() => {
              void action("resume");
            }}
            onCancel={() => {
              void action("cancel");
            }}
            onBilling={openBilling}
            onRestart={() => {void leave(() => router.push("/chatbot"));}}
          />
          <DeliveryCard app={app} />

          {managementOpen && (
            <VisualPendingSection
              label="应用交付与管理"
              route="/app-detail/[id]:secondary"
            >
              <View testID="app-detail-secondary" style={{ gap: 14 }}>
                <BrandHeader testID="secondary-brand-header" />
                <InstanceControls app={app} reload={reload} />
                <PublicationSettings app={app} reload={reload} />
              </View>
            </VisualPendingSection>
          )}
        </>
      )}
    </ChatbotPage>
  );
}
