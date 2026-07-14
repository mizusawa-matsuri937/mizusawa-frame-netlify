"use client";

import {
  handleAuthCallback,
  login,
  logout,
  requestPasswordRecovery,
  signup,
  updateUser,
} from "@netlify/identity";
import { useEffect, useState, type FormEvent } from "react";
import type { ArchiveViewer } from "./data/media";

type Mode = "account" | "login" | "signup" | "recovery" | "reset";

export default function IdentityDialog({ open, viewer, onClose }: {
  open: boolean;
  viewer: ArchiveViewer;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<Mode>(viewer.signedIn ? "account" : "login");
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void handleAuthCallback().then((result) => {
      if (!active || !result) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      if (result.type === "recovery") {
        setMode("reset");
        setCallbackOpen(true);
        return;
      }
      window.location.reload();
    }).catch((caught) => {
      if (!active) return;
      setError(caught instanceof Error ? caught.message : "登录链接无效或已过期");
      setMode("login");
      setCallbackOpen(true);
    });
    return () => { active = false; };
  }, []);

  const close = () => {
    setError("");
    setMessage("");
    setPassword("");
    setMode(viewer.signedIn ? "account" : "login");
    setCallbackOpen(false);
    onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "login") {
        await login(email, password);
        window.location.reload();
      } else if (mode === "signup") {
        const user = await signup(email, password, name.trim() ? { full_name: name.trim() } : undefined);
        if (user.confirmedAt) window.location.reload();
        else {
          setMessage("确认邮件已经发送，请打开邮件中的链接完成注册。");
          setPassword("");
        }
      } else if (mode === "recovery") {
        await requestPasswordRecovery(email);
        setMessage("密码重设邮件已经发送，请打开邮件中的链接继续。");
      } else if (mode === "reset") {
        if (password.length < 8) throw new Error("新密码至少需要 8 个字符");
        await updateUser({ password });
        window.location.reload();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError("");
    try {
      await logout();
      window.location.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "退出失败，请稍后重试");
      setBusy(false);
    }
  };

  if (!open && !callbackOpen) return null;

  return (
    <div className="identity-dialog" role="dialog" aria-modal="true" aria-label="账户">
      <button type="button" className="identity-dialog__backdrop" onClick={close} aria-label="关闭账户窗口" />
      <section className="identity-dialog__panel">
        <header><div><span>NETLIFY IDENTITY</span><h2>{mode === "signup" ? "创建账户" : mode === "recovery" || mode === "reset" ? "重设密码" : mode === "account" ? "你的账户" : "登录收藏与评分"}</h2></div><button type="button" onClick={close}>CLOSE ×</button></header>
        {mode === "account" ? (
          <div className="identity-dialog__account">
            <p>当前登录账户</p>
            <strong>{viewer.displayName}</strong>
            <button type="button" disabled={busy} onClick={() => void signOut()}>退出登录 ↗</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            {mode === "signup" && <label>显示名称<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} /></label>}
            {mode !== "reset" && <label>邮箱<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
            {mode !== "recovery" && <label>{mode === "reset" ? "新密码" : "密码"}<input required type="password" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
            {error && <p className="identity-dialog__error" role="alert">{error}</p>}
            {message && <p className="identity-dialog__message" role="status">{message}</p>}
            <button type="submit" disabled={busy}>{busy ? "处理中…" : mode === "signup" ? "注册并发送确认邮件" : mode === "recovery" ? "发送重设邮件" : mode === "reset" ? "保存新密码" : "登录"} ↗</button>
          </form>
        )}
        {mode !== "account" && mode !== "reset" && (
          <nav aria-label="账户操作">
            {mode !== "login" && <button type="button" onClick={() => { setMode("login"); setError(""); setMessage(""); }}>已有账户，返回登录</button>}
            {mode === "login" && <button type="button" onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>第一次来？创建账户</button>}
            {mode !== "recovery" && <button type="button" onClick={() => { setMode("recovery"); setError(""); setMessage(""); }}>忘记密码</button>}
          </nav>
        )}
      </section>
    </div>
  );
}
