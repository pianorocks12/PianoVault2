/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { signUpUser, signInUser, isOnline, formatFirestoreError } from "../firebaseService";
import { KeyRound, User, Sparkles, Music, Loader2, AlertCircle } from "lucide-react";

interface AuthScreenProps {
  onAuthSuccess: () => void;
}

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!username.trim()) {
      setErrorMessage("Username is required.");
      return;
    }
    if (!password) {
      setErrorMessage("Password is required.");
      return;
    }

    if (!isOnline()) {
      setErrorMessage("Network connection is required for authentication.");
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        await signInUser(username, password);
        setSuccessMessage("Sign in successful!");
        setTimeout(() => {
          onAuthSuccess();
        }, 1000);
      } else {
        await signUpUser(username, password);
        setSuccessMessage("Account created successfully!");
        setTimeout(() => {
          onAuthSuccess();
        }, 1000);
      }
    } catch (err: any) {
      setErrorMessage(formatFirestoreError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto my-12 p-6 md:p-8 bg-neutral-900 border border-neutral-800 rounded-2xl space-y-6 shadow-2xl museum-glow animate-fade-in">
      <div className="text-center space-y-2">
        <div className="mx-auto p-3 w-12 h-12 bg-amber-600 rounded-xl text-neutral-950 flex items-center justify-center shadow-lg shadow-amber-600/10">
          <Music className="w-6 h-6 stroke-[2.5]" />
        </div>
        <h2 className="text-2xl font-serif text-neutral-100 font-bold tracking-wide">
          {isLogin ? "Curator Access" : "Enlist New Curator"}
        </h2>
        <p className="text-xs text-neutral-400">
          {isLogin 
            ? "Sign in to synchronize your majestic piano records with the cloud" 
            : "Register a unique username and password to start multi-device syncing"}
        </p>
      </div>

      {errorMessage && (
        <div className="p-3.5 bg-red-950/40 border border-red-900/60 rounded-xl flex items-start gap-2 text-red-400 text-xs leading-relaxed">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 bg-emerald-950/40 border border-emerald-900/60 rounded-xl flex items-start gap-2 text-emerald-400 text-xs leading-relaxed">
          <Sparkles className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5 animate-pulse" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Username */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-amber-500" />
            <span>Username</span>
          </label>
          <input
            type="text"
            required
            placeholder="Enter unique username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
            className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 focus:border-amber-600 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none transition-colors"
          />
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-amber-500" />
            <span>Password</span>
          </label>
          <input
            type="password"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 focus:border-amber-600 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none transition-colors"
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-neutral-950 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-amber-600/10 mt-6"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Authenticating...</span>
            </>
          ) : (
            <span>{isLogin ? "Sign In" : "Register & Sign Up"}</span>
          )}
        </button>
      </form>

      {/* Switch Form */}
      <div className="text-center pt-2">
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setIsLogin(!isLogin);
            setErrorMessage("");
            setSuccessMessage("");
          }}
          className="text-xs text-amber-500 hover:text-amber-400 font-semibold transition-colors cursor-pointer"
        >
          {isLogin 
            ? "Don't have an account? Sign up here" 
            : "Already have an account? Sign in instead"}
        </button>
      </div>
    </div>
  );
}
