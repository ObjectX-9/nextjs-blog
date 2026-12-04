"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { preloadAdminFirstPage } from "../admin/first-page-data";

import "../admin/admin.css";

const fieldClass = "admin-field h-11 w-full border px-3 text-base disabled:opacity-60 sm:text-sm";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [loginAttempts, setLoginAttempts] = useState(0);
  const router = useRouter();
  const formDisabled = !isReady || isLoading || loginAttempts >= 5;

  // 检查是否已经登录
  useEffect(() => {
    setIsReady(true);
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/auth");
        const data = await response.json();
        if (data.isAuthenticated) {
          preloadAdminFirstPage("/admin/bookmarks");
          router.push("/admin/bookmarks");
          router.refresh();
        }
      } catch (error) {
        console.error("Auth check failed:", error);
      }
    };
    checkAuth();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // 基本验证
    if (!username.trim() || !password.trim()) {
      setError("请输入用户名和密码");
      return;
    }

    // 检查登录尝试次数
    if (loginAttempts >= 5) {
      setError("登录尝试次数过多，请稍后再试");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (data.success) {
        preloadAdminFirstPage("/admin/bookmarks");
        // 添加延时以确保 cookie 被正确设置
        setTimeout(() => {
          router.push("/admin/bookmarks");
        }, 100);
      } else {
        setLoginAttempts(prev => prev + 1);
        setError(data.error || "用户名或密码错误");
        // 清空密码输入
        setPassword("");
      }
    } catch (error) {
      console.error("Login error:", error);
      setError("登录失败，请检查网络连接");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="admin-theme h-dvh overflow-auto bg-background text-foreground">
      <div className="grid min-h-full place-items-center px-5 py-8">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-5 inline-flex min-h-11 items-center gap-2 rounded text-muted-foreground hover:text-foreground">
            <ArrowLeft size={16} aria-hidden /> 返回博客
          </Link>
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <span className="admin-brand-icon mb-4"><LayoutDashboard size={18} aria-hidden /></span>
            <h1 className="text-2xl font-semibold tracking-tight">管理员登录</h1>
            <form method="post" className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label htmlFor="username" className="block font-medium">用户名</label>
                <input
                  id="username"
                  name="username"
                  required
                  className={fieldClass}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={formDisabled}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="password" className="block font-medium">密码</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  className={fieldClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={formDisabled}
                  autoComplete="current-password"
                />
              </div>
              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
                  {error}
                </div>
              )}
              {loginAttempts > 0 && (
                <p className="text-xs text-muted-foreground">剩余尝试次数 {5 - loginAttempts}</p>
              )}
              <Button type="submit" className="admin-action h-11 w-full gap-2" aria-busy={isLoading} disabled={formDisabled}>
                {isLoading && <LoadingSpinner className="h-4 w-4" />}
                {isLoading ? "登录中…" : loginAttempts >= 5 ? "请稍后再试" : "登录"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
