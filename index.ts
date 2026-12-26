"use client";
// What happens in this file:
// - Provides a root entry re-export so tests and tooling can import from "../index"
// - Re-exports all public APIs from src/index.tsx

export * from "./src/index";
