import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Globe,
  Link2,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  XiangqiSendInviteConfirmModal,
  XiangqiTimeConfigPicker,
  formatClockMs,
} from './XiangqiModals';
import {
  loadLocalXiangqiTournaments,
  saveLocalXiangqiTournaments,
} from './XiangqiStorage';
import type {
  XiangqiColor,
  XiangqiMachineOption,
  XiangqiRoomSummary,
  XiangqiRulePreset,
  XiangqiSettings,
  XiangqiTimeConfig,
  XiangqiTournament,
  XiangqiTournamentFormat,
  XiangqiTournamentParticipant,
} from './XiangqiTypes';
import {
  XiangqiClientSnapshot,
  fetchXiangqiRooms,
  fetchXiangqiTournaments,
  inspectXiangqiRoom,
  xiangqiWsClient,
} from './xiangqiWsClient';

export type XiangqiOnlineTab = 'create' | 'join' | 'quick';

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for non-HTTPS LAN access
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface XiangqiOnlineLobbyViewProps {
  wsSnap: XiangqiClientSnapshot;
  settings: XiangqiSettings;
  elo: number;
  initialTab: XiangqiOnlineTab;
  initialJoinCode?: string | null;
  machines?: XiangqiMachineOption[];
  currentMachineKey?: string | null;
  currentMachineName?: string | null;
  lockedMachineKey?: string | null;
  onUpdateSettings: (next: XiangqiSettings) => void;
  onBackToMenu: () => void;
}

export const XiangqiOnlineLobbyView: React.FC<XiangqiOnlineLobbyViewProps> = ({
  wsSnap,
  settings,
  elo,
  initialTab,
  initialJoinCode,
  machines = [],
  currentMachineKey = null,
  currentMachineName = null,
  lockedMachineKey = null,
  onUpdateSettings,
  onBackToMenu,
}) => {
  const [tab, setTab] = useState<XiangqiOnlineTab>(initialTab);
  const [preferredColor, setPreferredColor] = useState<XiangqiColor>('red');
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [timeConfig, setTimeConfig] = useState<XiangqiTimeConfig>(settings.timeConfig);
  const [rulePreset, setRulePreset] = useState<XiangqiRulePreset>(settings.rulePreset);

  const [joinCodeInput, setJoinCodeInput] = useState(
    initialJoinCode ? initialJoinCode.trim().toUpperCase() : ''
  );
  const [inspecting, setInspecting] = useState(false);
  const [inspectedRoom, setInspectedRoom] = useState<{
    room: XiangqiRoomSummary;
    joinable: boolean;
  } | null>(null);
  const [publicRooms, setPublicRooms] = useState<XiangqiRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [dismissedNoticeId, setDismissedNoticeId] = useState<number | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [waitSec, setWaitSec] = useState(0);
  const [targetInviteMachineKey, setTargetInviteMachineKey] = useState<string>('');
  const [inviteConfirmOpen, setInviteConfirmOpen] = useState(false);
  const hasInitializedInviteTargetRef = useRef<boolean>(false);

  const myActiveMachine = useMemo(
    () => machines.find((m) => m.key === (lockedMachineKey || currentMachineKey)) || null,
    [machines, lockedMachineKey, currentMachineKey]
  );

  const otherMachines = useMemo(
    () => machines.filter((m) => m.key !== (lockedMachineKey || currentMachineKey)),
    [machines, lockedMachineKey, currentMachineKey]
  );

  const targetMachineObj = useMemo(
    () => otherMachines.find((m) => m.key === targetInviteMachineKey) || null,
    [otherMachines, targetInviteMachineKey]
  );

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCodeInput(initialJoinCode.trim().toUpperCase());
    }
  }, [initialJoinCode]);

  useEffect(() => {
    if (wsSnap.room) return;
    if (!hasInitializedInviteTargetRef.current && otherMachines.length > 0) {
      hasInitializedInviteTargetRef.current = true;
      setTargetInviteMachineKey(otherMachines[0].key);
      return;
    }
    if (
      targetInviteMachineKey !== '' &&
      !otherMachines.some((m) => m.key === targetInviteMachineKey)
    ) {
      setTargetInviteMachineKey(otherMachines[0]?.key || '');
    }
  }, [wsSnap.room, targetInviteMachineKey, otherMachines]);

  useEffect(() => {
    const activeLockedName = lockedMachineKey
      ? machines.find((m) => m.key === lockedMachineKey)?.name || currentMachineName || null
      : null;
    xiangqiWsClient.ensureConnected();
    xiangqiWsClient.setPresence({
      playerName: settings.playerName,
      elo,
      lockedMachineKey: lockedMachineKey || null,
      lockedMachineName: activeLockedName,
    });
  }, [settings.playerName, elo, lockedMachineKey, machines, currentMachineName]);

  const loadRoomsList = async () => {
    setLoadingRooms(true);
    setLocalError(null);
    try {
      const list = await fetchXiangqiRooms();
      setPublicRooms(list);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Không thể tải danh sách phòng.');
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (tab === 'join' && !wsSnap.room) {
      void loadRoomsList();
    }
  }, [tab, wsSnap.room]);

  useEffect(() => {
    if (wsSnap.room?.status !== 'WAITING' && !wsSnap.searchingQuickMatch) {
      setWaitSec(0);
      return;
    }
    const id = window.setInterval(() => setWaitSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [wsSnap.room?.status, wsSnap.searchingQuickMatch]);

  const handleCopy = async (kind: 'code' | 'link', text: string) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setLocalNotice(null);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } else {
      setLocalNotice(
        kind === 'code' ? `Mã phòng của bạn: ${text}` : `Link mời của bạn: ${text}`
      );
    }
  };

  const executeCreateRoom = (inviteKey: string | null, inviteName: string | null) => {
    setInviteConfirmOpen(false);
    setLocalError(null);
    setLocalNotice(null);
    const ok = xiangqiWsClient.createRoom({
      playerName: settings.playerName,
      elo,
      preferredColor,
      isPublic,
      timeConfig,
      rulePreset,
      fromMachineKey: myActiveMachine?.key || currentMachineKey || null,
      fromMachineName: myActiveMachine?.name || currentMachineName || null,
      targetMachineKey: inviteKey,
      targetMachineName: inviteName,
    });
    if (!ok) {
      setLocalNotice(
        'Đang kết nối lại máy chủ thời gian thực, vui lòng bấm tạo lại sau giây lát...'
      );
    }
  };

  const handleCreateRoomClick = () => {
    if (targetInviteMachineKey && targetMachineObj) {
      setInviteConfirmOpen(true);
      return;
    }
    executeCreateRoom(null, null);
  };

  const handleInspectCode = async () => {
    const clean = joinCodeInput.trim().toUpperCase();
    if (!clean) {
      setLocalError('Vui lòng nhập mã phòng.');
      return;
    }
    setInspecting(true);
    setLocalError(null);
    setInspectedRoom(null);
    try {
      const info = await inspectXiangqiRoom(clean);
      setInspectedRoom(info);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Không tìm thấy phòng.');
    } finally {
      setInspecting(false);
    }
  };

  const handleJoinRoom = (roomId: string) => {
    setLocalError(null);
    setLocalNotice(null);
    xiangqiWsClient.joinRoom({
      roomId: roomId.trim().toUpperCase(),
      playerName: settings.playerName,
      elo,
      machineKey: myActiveMachine?.key || currentMachineKey || null,
      machineName: myActiveMachine?.name || currentMachineName || null,
    });
  };

  const handleQuickMatch = () => {
    setLocalError(null);
    setLocalNotice(null);
    xiangqiWsClient.joinQuickMatch({
      playerName: settings.playerName,
      elo,
      timeConfig,
      rulePreset,
    });
  };

  const activeServerNotice =
    wsSnap.lastNotice && wsSnap.lastNotice.id !== dismissedNoticeId
      ? wsSnap.lastNotice
      : null;
  const visibleNoticeText = localNotice || activeServerNotice?.message || null;

  const waitingRoom = wsSnap.room?.status === 'WAITING' ? wsSnap.room : null;

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-amber-50">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (waitingRoom) xiangqiWsClient.cancelWaitingRoom();
              if (wsSnap.searchingQuickMatch) xiangqiWsClient.cancelQuickMatch();
              onBackToMenu();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-800/70 bg-[#2A1812] hover:bg-[#3A221A] text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại</span>
          </button>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold font-display text-white">
              Đấu Trường Cờ Tướng Online
            </h3>
            <p className="text-[11px] text-amber-200/75">
              Chơi trực tiếp giữa 2 thiết bị theo thời gian thực · Đồng bộ nước đi & đồng hồ từ máy chủ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${
              wsSnap.connectionStatus === 'connected'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {wsSnap.connectionStatus === 'connected' ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <WifiOff className="w-3.5 h-3.5" />
            )}
            <span>
              {wsSnap.connectionStatus === 'connected'
                ? 'Máy chủ sẵn sàng'
                : 'Đang kết nối...'}
            </span>
          </span>
          {wsSnap.connectionStatus !== 'connected' && (
            <button
              type="button"
              onClick={() => xiangqiWsClient.forceReconnectNow()}
              className="px-2.5 py-1.5 rounded-xl border border-amber-400/50 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 cursor-pointer"
            >
              Kết nối lại
            </button>
          )}
        </div>
      </div>

      {/* Notice Banner (Declined Invite / Room Closed / Clipboard Fallback) */}
      {visibleNoticeText && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-950/50 px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-bold text-amber-100">
          <span>{visibleNoticeText}</span>
          <button
            type="button"
            onClick={() => {
              setLocalNotice(null);
              if (activeServerNotice) setDismissedNoticeId(activeServerNotice.id);
            }}
            className="p-1 text-amber-300/80 hover:text-white cursor-pointer shrink-0"
            aria-label="Đóng thông báo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Waiting Room View */}
      {waitingRoom ? (
        <div className="rounded-2xl border border-amber-500/35 bg-[#1B100C] p-6 text-amber-50 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-amber-300 uppercase">
                Trạng thái: Đang chờ đối thủ thật vào phòng (1/2)
              </span>
              <h4 className="text-xl font-extrabold font-display text-white mt-0.5">
                Phòng Đấu Trực Tuyến
              </h4>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-amber-200/70">Thời gian chờ</div>
              <div className="font-mono text-lg font-black text-sky-300 tabular-nums">
                {formatClockMs(waitSec * 1000)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-400/30 bg-[#120A07] p-6 text-center space-y-3">
            <div className="text-xs font-bold text-amber-200/80 uppercase">
              Mã phòng chia sẻ
            </div>
            <div className="font-mono text-3xl sm:text-4xl font-black tracking-[0.28em] text-amber-300">
              {waitingRoom.roomId}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleCopy('code', waitingRoom.roomId)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-700/70 bg-[#261611] hover:bg-[#362018] text-xs font-bold cursor-pointer"
              >
                {copiedType === 'code' ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-amber-300" />
                )}
                <span>{copiedType === 'code' ? 'Đã chép mã' : 'Sao chép mã phòng'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = new URL(window.location.origin + window.location.pathname);
                  url.searchParams.set('xiangqiRoom', waitingRoom.roomId);
                  void handleCopy('link', url.toString());
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                {copiedType === 'link' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                <span>{copiedType === 'link' ? 'Đã chép link mời' : 'Sao chép link mời'}</span>
              </button>
            </div>
            <p className="text-xs text-amber-200/70 max-w-md mx-auto">
              Gửi mã phòng hoặc link mời này cho bạn bè ở thiết bị khác để mở thẳng bàn cờ Cờ Tướng.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
              <div className="text-amber-200/70">Chủ phòng</div>
              <div className="font-extrabold text-white mt-0.5">
                {settings.playerName} ({wsSnap.yourColor === 'red' ? 'Quân Đỏ' : 'Quân Đen'})
              </div>
            </div>
            <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
              <div className="text-amber-200/70">Chế độ đồng hồ</div>
              <div className="font-extrabold text-white mt-0.5">
                {waitingRoom.timeConfig.baseTimeSec
                  ? `${Math.round(waitingRoom.timeConfig.baseTimeSec / 60)} phút`
                  : 'Không giới hạn'}
                {waitingRoom.timeConfig.incrementMode !== 'none'
                  ? ` +${waitingRoom.timeConfig.incrementSec}s/nước`
                  : ''}
              </div>
            </div>
            <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
              <div className="text-amber-200/70">Hiển thị phòng</div>
              <div className="font-extrabold text-white mt-0.5">
                {waitingRoom.isPublic ? 'Công khai + Mã mời' : 'Riêng tư (Chỉ qua mã/link)'}
              </div>
            </div>
            <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-3">
              <div className="text-amber-200/70">
                {waitingRoom.targetMachineName ? 'Đã gửi thông báo tới' : 'Hình thức mời'}
              </div>
              <div
                className={`font-extrabold mt-0.5 ${
                  waitingRoom.targetMachineName ? 'text-emerald-300' : 'text-sky-300'
                }`}
              >
                {waitingRoom.targetMachineName
                  ? `Máy ${waitingRoom.targetMachineName}${
                      waitingRoom.targetMachineKey &&
                      !wsSnap.onlineMachines.includes(waitingRoom.targetMachineKey)
                        ? ' (offline — gửi mã/link)'
                        : ''
                    }`
                  : 'Tự chia sẻ mã / link mời'}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => xiangqiWsClient.cancelWaitingRoom()}
              className="px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-extrabold cursor-pointer"
            >
              Hủy phòng
            </button>
          </div>
        </div>
      ) : wsSnap.searchingQuickMatch ? (
        <div className="rounded-2xl border border-amber-500/35 bg-[#1B100C] p-8 text-center text-amber-50 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <Loader2 className="w-7 h-7 animate-spin" />
          </div>
          <h4 className="text-lg font-extrabold font-display text-white">
            Đang tìm đối thủ thật đang online...
          </h4>
          <p className="text-xs text-amber-200/75 max-w-md mx-auto">
            Hệ thống chỉ ghép với người chơi thật cùng tìm trận trên máy chủ (không dùng máy giả lập).
            Thời gian chờ: <span className="font-mono font-bold text-amber-300">{formatClockMs(waitSec * 1000)}</span>
          </p>
          <button
            type="button"
            onClick={() => xiangqiWsClient.cancelQuickMatch()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-extrabold cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Hủy tìm trận</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] p-5 text-amber-50 space-y-5">
          {/* Player Identity + Sub-Tabs */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-amber-900/60">
            <div className="flex items-center gap-2">
              {[
                { id: 'create' as const, label: 'Tạo phòng', icon: Plus },
                { id: 'join' as const, label: 'Tham gia phòng', icon: Search },
                { id: 'quick' as const, label: 'Chơi nhanh', icon: Swords },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#281711] text-amber-100 hover:bg-[#382118]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-amber-200/80 whitespace-nowrap">
                Tên của bạn:
              </label>
              <input
                type="text"
                maxLength={32}
                value={settings.playerName}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, playerName: e.target.value })
                }
                className="w-44 bg-[#120A07] border border-amber-800 rounded-xl px-3 py-1.5 text-xs text-white font-semibold"
              />
            </div>
          </div>

          {(localError || wsSnap.lastError) && (
            <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-2.5 text-xs font-bold text-rose-200">
              {localError || wsSnap.lastError?.message}
            </div>
          )}

          {tab === 'create' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-amber-300 uppercase">
                    Chọn quân & Quyền riêng tư
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPreferredColor('red')}
                      className={`p-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        preferredColor === 'red'
                          ? 'border-red-400 bg-red-500/20 text-red-200'
                          : 'border-amber-900/50 bg-[#160D09] text-amber-100/75'
                      }`}
                    >
                      Quân Đỏ (Đi trước)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreferredColor('black')}
                      className={`p-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        preferredColor === 'black'
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-amber-900/50 bg-[#160D09] text-amber-100/75'
                      }`}
                    >
                      Quân Đen (Đi sau)
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPublic(true)}
                      className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        isPublic
                          ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                          : 'border-amber-900/50 bg-[#160D09] text-amber-100/70'
                      }`}
                    >
                      Phòng công khai
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPublic(false)}
                      className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        !isPublic
                          ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                          : 'border-amber-900/50 bg-[#160D09] text-amber-100/70'
                      }`}
                    >
                      Chỉ tạo mã / link mời
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-amber-300 uppercase">
                    Đồng hồ & Bộ luật
                  </div>
                  <XiangqiTimeConfigPicker value={timeConfig} onChange={setTimeConfig} />
                  <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-amber-200/80">Luật xử lý:</span>
                    <select
                      value={rulePreset}
                      onChange={(e) => setRulePreset(e.target.value as XiangqiRulePreset)}
                      className="bg-[#120A07] border border-amber-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="international">Chuẩn Quốc tế</option>
                      <option value="casual">Giao hữu</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Target Workstation Direct Invitation */}
              {otherMachines.length > 0 && (
                <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-2">
                  <div className="text-xs font-extrabold text-amber-300 uppercase">
                    Gửi lời mời trực tiếp đến máy phụ trách khác
                  </div>
                  <div className="space-y-1.5">
                    {otherMachines.map((m) => {
                      const isMachineOnline = wsSnap.onlineMachines.includes(m.key);
                      return (
                        <label
                          key={m.key}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border cursor-pointer text-xs ${
                            targetInviteMachineKey === m.key
                              ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                              : 'border-amber-900/50 bg-[#160D09] text-amber-100/80'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-bold min-w-0">
                            <input
                              type="radio"
                              name="xiangqiTargetInviteMachine"
                              checked={targetInviteMachineKey === m.key}
                              onChange={() => setTargetInviteMachineKey(m.key)}
                              className="accent-amber-400"
                            />
                            <span className="truncate">Mời máy {m.name}</span>
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                isMachineOnline
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-[#2A1812] text-amber-200/70'
                              }`}
                            >
                              {isMachineOnline ? 'Online' : 'Offline'}
                            </span>
                          </span>
                          <span className="text-[11px] text-amber-200/70 shrink-0">
                            {m.supervisor}
                          </span>
                        </label>
                      );
                    })}
                    <label
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border cursor-pointer text-xs ${
                        targetInviteMachineKey === ''
                          ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                          : 'border-amber-900/50 bg-[#160D09] text-amber-100/80'
                      }`}
                    >
                      <input
                        type="radio"
                        name="xiangqiTargetInviteMachine"
                        checked={targetInviteMachineKey === ''}
                        onChange={() => setTargetInviteMachineKey('')}
                        className="accent-sky-400"
                      />
                      <span className="font-bold">Chỉ tạo mã phòng / link mời (tự chia sẻ cho bạn bè)</span>
                    </label>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleCreateRoomClick}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {targetMachineObj
                    ? `Tạo phòng & Mời ${targetMachineObj.name}`
                    : 'Tạo phòng & Lấy mã mời'}
                </span>
              </button>
            </div>
          )}

          {tab === 'join' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-3">
                <div className="text-xs font-extrabold text-amber-300 uppercase">
                  Nhập mã phòng bạn bè gửi
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="VD: Q29X9T"
                    maxLength={12}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleInspectCode();
                    }}
                    className="flex-1 min-w-[180px] bg-[#120A07] border border-amber-800 rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold tracking-widest text-white uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => void handleInspectCode()}
                    disabled={inspecting}
                    className="px-4 py-2.5 rounded-xl border border-amber-700 bg-[#2E1B14] hover:bg-[#3E251C] text-xs font-extrabold cursor-pointer"
                  >
                    {inspecting ? 'Đang kiểm tra...' : 'Kiểm tra mã'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJoinRoom(joinCodeInput)}
                    disabled={!joinCodeInput.trim()}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Vào phòng ngay
                  </button>
                </div>

                {inspectedRoom && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-extrabold text-white">
                        Phòng {inspectedRoom.room.roomId}
                      </span>{' '}
                      · Chủ phòng: {inspectedRoom.room.hostName}
                      {inspectedRoom.room.hostMachineName
                        ? ` (${inspectedRoom.room.hostMachineName})`
                        : ''}{' '}
                      ({inspectedRoom.room.hostColor === 'red' ? 'Cầm Đỏ' : 'Cầm Đen'}) ·{' '}
                      {inspectedRoom.room.timeConfig.baseTimeSec
                        ? `${Math.round(inspectedRoom.room.timeConfig.baseTimeSec / 60)}p`
                        : 'Không giới hạn'}
                    </div>
                    {inspectedRoom.joinable ? (
                      <button
                        type="button"
                        onClick={() => handleJoinRoom(inspectedRoom.room.roomId)}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold cursor-pointer"
                      >
                        Tham gia
                      </button>
                    ) : (
                      <span className="text-rose-300 font-bold">Phòng đã đủ hoặc kết thúc</span>
                    )}
                  </div>
                )}
              </div>

              {/* Public Rooms */}
              <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-amber-300 uppercase">
                    <Globe className="w-4 h-4" />
                    <span>Phòng công khai đang mở</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadRoomsList()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#160D09] border border-amber-800 text-[11px] font-bold hover:bg-[#2F1C15] cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                    <span>Làm mới</span>
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <div className="py-6 text-center text-xs text-amber-200/70">
                    Hiện chưa có phòng công khai nào đang chờ. Bạn có thể tạo phòng mới hoặc dùng Tìm đối thủ nhanh!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {publicRooms.map((rm) => (
                      <div
                        key={rm.roomId}
                        className="rounded-xl border border-amber-800/50 bg-[#160D09] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {rm.hostName}
                            {rm.hostMachineName ? ` (${rm.hostMachineName})` : ''}{' '}
                            <span className="font-mono text-amber-300">#{rm.roomId}</span>
                          </div>
                          <div className="text-[11px] text-amber-200/70">
                            Bạn cầm {rm.hostColor === 'red' ? 'Đen' : 'Đỏ'} ·{' '}
                            {rm.timeConfig.baseTimeSec
                              ? `${Math.round(rm.timeConfig.baseTimeSec / 60)} phút`
                              : 'Không giới hạn'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleJoinRoom(rm.roomId)}
                          className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shrink-0 cursor-pointer"
                        >
                          Vào đấu
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'quick' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-900/50 bg-[#241510] p-4 space-y-3">
                <div className="text-xs font-extrabold text-amber-300 uppercase">
                  Cấu hình trận ghép nhanh (Chỉ ghép người chơi thật)
                </div>
                <XiangqiTimeConfigPicker value={timeConfig} onChange={setTimeConfig} />
              </div>

              <button
                type="button"
                onClick={handleQuickMatch}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-sm font-extrabold cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Tìm đối thủ thật ngay</span>
              </button>
            </div>
          )}
        </div>
      )}

      <XiangqiSendInviteConfirmModal
        open={inviteConfirmOpen && Boolean(targetMachineObj)}
        fromMachineName={myActiveMachine?.name || currentMachineName || 'Máy hiện tại'}
        targetMachineName={targetMachineObj?.name || ''}
        targetMachineOnline={
          targetMachineObj ? wsSnap.onlineMachines.includes(targetMachineObj.key) : undefined
        }
        timeConfig={timeConfig}
        rulePreset={rulePreset}
        onCancel={() => setInviteConfirmOpen(false)}
        onConfirm={() => {
          if (!targetMachineObj) return;
          executeCreateRoom(targetMachineObj.key, targetMachineObj.name);
        }}
      />
    </div>
  );
};

// ===== Tournament Center (Online Server + Local Bracket) =====

interface XiangqiTournamentViewProps {
  wsSnap: XiangqiClientSnapshot;
  settings: XiangqiSettings;
  playerId: string;
  elo: number;
  onBackToMenu: () => void;
  onLaunchLocalMatch: (params: {
    tournamentId: string;
    matchId: string;
    redName: string;
    blackName: string;
    timeConfig: XiangqiTimeConfig;
  }) => void;
}

export const XiangqiTournamentView: React.FC<XiangqiTournamentViewProps> = ({
  wsSnap,
  settings,
  playerId,
  elo,
  onBackToMenu,
  onLaunchLocalMatch,
}) => {
  const [scope, setScope] = useState<'online' | 'local'>('online');
  const [onlineList, setOnlineList] = useState<XiangqiTournament[]>(wsSnap.tournaments);
  const [localList, setLocalList] = useState<XiangqiTournament[]>(() =>
    loadLocalXiangqiTournaments()
  );

  // Create form
  const [title, setTitle] = useState('Giải Cờ Tướng Giao Hữu');
  const [format, setFormat] = useState<XiangqiTournamentFormat>('knockout');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [timeConfig, setTimeConfig] = useState<XiangqiTimeConfig>(settings.timeConfig);
  const [localNamesText, setLocalNamesText] = useState(
    `${settings.playerName}\nKỳ thủ 2\nKỳ thủ 3\nKỳ thủ 4`
  );

  useEffect(() => {
    setOnlineList(wsSnap.tournaments);
  }, [wsSnap.tournaments]);

  useEffect(() => {
    xiangqiWsClient.ensureConnected();
    fetchXiangqiTournaments()
      .then((list) => setOnlineList(list))
      .catch(() => {});
  }, []);

  const handleCreateOnline = () => {
    xiangqiWsClient.createTournament({
      title: title.trim() || 'Giải Cờ Tướng Online',
      format,
      maxPlayers,
      timeConfig,
      playerName: settings.playerName,
      elo,
    });
  };

  const handleCreateLocal = () => {
    const names = localNamesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
    if (names.length < 2) return;

    const participants: XiangqiTournamentParticipant[] = names.map((name, idx) => ({
      id: `loc_${idx}_${Date.now().toString(36)}`,
      name: name.slice(0, 28),
      elo: 1200,
      score: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      buchholz: 0,
      eliminated: false,
    }));

    const matches: XiangqiTournament['matches'] = [];
    if (format === 'round_robin') {
      let idx = 1;
      for (let i = 0; i < participants.length; i++) {
        for (let j = i + 1; j < participants.length; j++) {
          matches.push({
            id: `ltm_${idx++}`,
            round: 1,
            redId: participants[i].id,
            blackId: participants[j].id,
            winnerId: null,
            roomId: null,
            status: 'pending',
          });
        }
      }
    } else {
      for (let i = 0; i < participants.length; i += 2) {
        const a = participants[i];
        const b = participants[i + 1];
        if (!b) {
          matches.push({
            id: `ltm_1_${i}`,
            round: 1,
            redId: a.id,
            blackId: null,
            winnerId: a.id,
            roomId: null,
            status: 'finished',
          });
          a.score += 1;
          a.wins += 1;
        } else {
          matches.push({
            id: `ltm_1_${i}`,
            round: 1,
            redId: a.id,
            blackId: b.id,
            winnerId: null,
            roomId: null,
            status: 'pending',
          });
        }
      }
    }

    const nextTour: XiangqiTournament = {
      id: `LOC_${Date.now().toString(36).toUpperCase()}`,
      title: title.trim() || 'Giải Nội Bộ',
      format,
      status: 'in_progress',
      maxPlayers: participants.length,
      hostPlayerId: playerId,
      timeConfig,
      participants,
      matches,
      currentRound: 1,
      createdAt: Date.now(),
    };

    const updated = [nextTour, ...localList].slice(0, 20);
    setLocalList(updated);
    saveLocalXiangqiTournaments(updated);
  };

  const formatLabel = (f: XiangqiTournamentFormat) =>
    f === 'knockout'
      ? 'Loại trực tiếp'
      : f === 'round_robin'
      ? 'Vòng tròn tính điểm'
      : 'Hệ Thụy Sĩ (Swiss)';

  const activeTournaments = scope === 'online' ? onlineList : localList;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-500/30 bg-[#1B100C] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-amber-50">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-800/70 bg-[#2A1812] hover:bg-[#3A221A] text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại</span>
          </button>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold font-display text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span>Hệ thống Giải đấu Cờ Tướng</span>
            </h3>
            <p className="text-[11px] text-amber-200/75">
              Hỗ trợ Loại trực tiếp, Vòng tròn, Swiss · Online nhiều thiết bị hoặc Giải nội bộ cùng thiết bị
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScope('online')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              scope === 'online'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#2A1812] text-amber-100 hover:bg-[#3A221A]'
            }`}
          >
            Giải Online (Máy chủ)
          </button>
          <button
            type="button"
            onClick={() => setScope('local')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              scope === 'local'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#2A1812] text-amber-100 hover:bg-[#3A221A]'
            }`}
          >
            Giải Nội bộ (Cùng máy)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Create Tournament Form */}
        <div className="lg:col-span-5 rounded-2xl border border-amber-500/30 bg-[#1B100C] p-4 text-amber-50 space-y-3.5">
          <div className="text-xs font-extrabold text-amber-300 uppercase flex items-center gap-2">
            <Shield className="w-4 h-4" />
            <span>
              {scope === 'online' ? 'Tạo Giải Online mới' : 'Tạo Giải Nội bộ mới'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-200/80 mb-1">
              Tên giải đấu
            </label>
            <input
              type="text"
              maxLength={40}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#120A07] border border-amber-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-amber-200/80 mb-1">
                Thể thức
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as XiangqiTournamentFormat)}
                className="w-full bg-[#120A07] border border-amber-800 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                <option value="knockout">Loại trực tiếp</option>
                <option value="round_robin">Vòng tròn</option>
                <option value="swiss">Hệ Thụy Sĩ</option>
              </select>
            </div>

            {scope === 'online' && (
              <div>
                <label className="block text-xs font-bold text-amber-200/80 mb-1">
                  Số kỳ thủ tối đa
                </label>
                <select
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="w-full bg-[#120A07] border border-amber-800 rounded-xl px-2.5 py-2 text-xs text-white"
                >
                  <option value={4}>4 kỳ thủ</option>
                  <option value={6}>6 kỳ thủ</option>
                  <option value={8}>8 kỳ thủ</option>
                  <option value={16}>16 kỳ thủ</option>
                </select>
              </div>
            )}
          </div>

          {scope === 'local' && (
            <div>
              <label className="block text-xs font-bold text-amber-200/80 mb-1">
                Danh sách kỳ thủ (mỗi dòng 1 người, 2-8 người)
              </label>
              <textarea
                rows={4}
                value={localNamesText}
                onChange={(e) => setLocalNamesText(e.target.value)}
                className="w-full bg-[#120A07] border border-amber-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          )}

          <div>
            <div className="text-xs font-bold text-amber-200/80 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Thời gian mỗi ván</span>
            </div>
            <XiangqiTimeConfigPicker value={timeConfig} onChange={setTimeConfig} />
          </div>

          <button
            type="button"
            onClick={scope === 'online' ? handleCreateOnline : handleCreateLocal}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{scope === 'online' ? 'Mở giải Online' : 'Khởi tạo bảng đấu Nội bộ'}</span>
          </button>
        </div>

        {/* Active Tournaments & Brackets */}
        <div className="lg:col-span-7 space-y-3">
          {activeTournaments.length === 0 ? (
            <div className="rounded-2xl border border-amber-500/25 bg-[#1B100C] p-10 text-center text-xs text-amber-200/75">
              Chưa có giải đấu nào trong mục này. Hãy tạo giải đấu mới ở cột bên trái!
            </div>
          ) : (
            activeTournaments.map((tour) => {
              const joined = tour.participants.some((p) => p.id === playerId);
              const isHost = tour.hostPlayerId === playerId;
              return (
                <div
                  key={tour.id}
                  className="rounded-2xl border border-amber-500/30 bg-[#1B100C] p-4 text-amber-50 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-white">{tour.title}</div>
                      <div className="text-[11px] text-amber-200/75">
                        {formatLabel(tour.format)} · {tour.participants.length}/{tour.maxPlayers}{' '}
                        kỳ thủ ·{' '}
                        {tour.status === 'open'
                          ? 'Đang mở đăng ký'
                          : tour.status === 'in_progress'
                          ? `Đang thi đấu (Vòng ${tour.currentRound})`
                          : 'Đã hoàn thành'}
                      </div>
                    </div>

                    {scope === 'online' && tour.status === 'open' && (
                      <div className="flex items-center gap-2">
                        {!joined && tour.participants.length < tour.maxPlayers && (
                          <button
                            type="button"
                            onClick={() =>
                              xiangqiWsClient.joinTournament({
                                tournamentId: tour.id,
                                playerName: settings.playerName,
                                elo,
                              })
                            }
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                          >
                            Đăng ký tham gia
                          </button>
                        )}
                        {isHost && tour.participants.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => xiangqiWsClient.startTournament(tour.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                          >
                            Bắt đầu chia cặp
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Standings */}
                  <div className="rounded-xl border border-amber-900/50 bg-[#130A07] p-2.5 space-y-1">
                    <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5 px-1">
                      <Users className="w-3.5 h-3.5" />
                      <span>Bảng xếp hạng / Danh sách kỳ thủ</span>
                    </div>
                    {[...tour.participants]
                      .sort((a, b) => b.score - a.score || b.buchholz - a.buchholz)
                      .map((p, idx) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between px-2 py-1 rounded-lg text-xs text-amber-100"
                        >
                          <span>
                            #{idx + 1} {p.name}{' '}
                            {p.eliminated && (
                              <span className="text-[10px] text-rose-400">(Đã loại)</span>
                            )}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-amber-300">
                            {p.score} điểm ({p.wins}T/{p.draws}H/{p.losses}B)
                          </span>
                        </div>
                      ))}
                  </div>

                  {/* Matches */}
                  {tour.matches.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-amber-300">
                        Lịch cặp đấu
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {tour.matches.map((m) => {
                          const redP = tour.participants.find((p) => p.id === m.redId);
                          const blackP = tour.participants.find((p) => p.id === m.blackId);
                          const canLaunchOnline =
                            scope === 'online' &&
                            m.status !== 'finished' &&
                            (m.redId === playerId || m.blackId === playerId);
                          const canLaunchLocal =
                            scope === 'local' &&
                            m.status === 'pending' &&
                            Boolean(redP && blackP);
                          const winnerName =
                            m.winnerId === 'draw'
                              ? 'Hòa'
                              : tour.participants.find((p) => p.id === m.winnerId)?.name;

                          return (
                            <div
                              key={m.id}
                              className="rounded-xl border border-amber-900/50 bg-[#241510] p-2.5 text-xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-[10px] text-amber-200/70 font-bold">
                                <span>Vòng {m.round}</span>
                                <span>
                                  {m.status === 'finished'
                                    ? `Kết quả: ${winnerName || 'Xong'}`
                                    : m.status === 'active'
                                    ? 'Đang đấu'
                                    : 'Chờ đấu'}
                                </span>
                              </div>
                              <div className="font-bold text-white truncate">
                                <span className="text-red-300">{redP?.name || 'BYE'}</span> vs{' '}
                                <span className="text-sky-300">{blackP?.name || 'BYE'}</span>
                              </div>
                              {canLaunchOnline && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    xiangqiWsClient.launchTournamentMatch(tour.id, m.id)
                                  }
                                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Vào bàn đấu Online</span>
                                </button>
                              )}
                              {canLaunchLocal && redP && blackP && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onLaunchLocalMatch({
                                      tournamentId: tour.id,
                                      matchId: m.id,
                                      redName: redP.name,
                                      blackName: blackP.name,
                                      timeConfig: tour.timeConfig,
                                    })
                                  }
                                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Thi đấu ván này</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
