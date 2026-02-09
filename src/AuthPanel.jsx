import React, { useState } from "react";
import { auth } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";

export default function AuthPanel({ user }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setErr("");
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (e2) {
      setErr(e2?.message || "Auth error");
    }
  }

  if (user) {
    return (
      <div className="row">
        <span className="pill">Signed in as <b style={{ color: "var(--text)" }}>{user.email}</b></span>
        <button className="button" onClick={() => signOut(auth)}>Sign out</button>
      </div>
    );
  }

  return (
    <div className="panel">
      <p className="big" style={{ marginBottom: 4 }}>
        {isSignUp ? "Create account" : "Sign in"}
      </p>
      <p className="sub" style={{ marginTop: 0 }}>
        This will enable cloud sync across devices.
      </p>

      <form onSubmit={submit}>
        <div className="hr" />
        <input
          className="input"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div style={{ height: 10 }} />
        <input
          className="input"
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div style={{ height: 12 }} />
        <button className="button" type="submit">
          {isSignUp ? "Sign up" : "Sign in"}
        </button>
      </form>

      {err && (
        <p className="smallNote" style={{ marginTop: 10, color: "var(--warn)" }}>
          {err}
        </p>
      )}

      <div className="hr" />
      <button className="button" onClick={() => setIsSignUp((s) => !s)}>
        {isSignUp ? "Already have an account? Sign in" : "New here? Create an account"}
      </button>
    </div>
  );
}
