import { describe, it, expect } from "vitest";
import {
  isLoopbackAddress,
  isLoopbackOrigin,
  isAllowedClient,
} from "../src/net-guard";

describe("isLoopbackAddress", () => {
  it("accepts loopback forms", () => {
    expect(isLoopbackAddress("127.0.0.1")).toBe(true);
    expect(isLoopbackAddress("127.5.6.7")).toBe(true);
    expect(isLoopbackAddress("::1")).toBe(true);
    expect(isLoopbackAddress("::ffff:127.0.0.1")).toBe(true);
  });
  it("rejects non-loopback and empty", () => {
    expect(isLoopbackAddress("192.168.1.5")).toBe(false);
    expect(isLoopbackAddress("10.0.0.1")).toBe(false);
    expect(isLoopbackAddress("::ffff:192.168.1.5")).toBe(false);
    expect(isLoopbackAddress(undefined)).toBe(false);
    expect(isLoopbackAddress("")).toBe(false);
  });
});

describe("isLoopbackOrigin", () => {
  it("accepts our own loopback origins", () => {
    expect(isLoopbackOrigin("http://127.0.0.1:8584")).toBe(true);
    expect(isLoopbackOrigin("http://localhost:1234")).toBe(true);
    expect(isLoopbackOrigin("http://[::1]:1234")).toBe(true);
  });
  it("rejects foreign and malformed origins", () => {
    expect(isLoopbackOrigin("https://evil.example")).toBe(false);
    expect(isLoopbackOrigin("http://127.0.0.1.evil.com")).toBe(false);
    expect(isLoopbackOrigin("http://user@evil.com")).toBe(false);
    expect(isLoopbackOrigin("not a url")).toBe(false);
  });
});

describe("isAllowedClient", () => {
  it("allows a no-Origin client only from loopback", () => {
    // Non-browser local client (e.g. the native app) — allowed.
    expect(isAllowedClient(undefined, "127.0.0.1")).toBe(true);
    // Same header-less request from a LAN/VPN peer under --listen=0.0.0.0 — denied.
    expect(isAllowedClient(undefined, "192.168.1.50")).toBe(false);
    expect(isAllowedClient(undefined, undefined)).toBe(false);
  });
  it("allows a loopback Origin from a loopback peer, denies foreign", () => {
    expect(isAllowedClient("http://localhost:1", "127.0.0.1")).toBe(true);
    // A browser page always sends Origin; a foreign one is denied even from loopback.
    expect(isAllowedClient("https://evil.example", "127.0.0.1")).toBe(false);
  });
  it("denies a forged loopback Origin from a non-loopback peer", () => {
    // The whole point: a LAN/VPN host under --listen cannot spoof its way in.
    expect(isAllowedClient("http://localhost", "192.168.1.50")).toBe(false);
    expect(isAllowedClient("http://127.0.0.1", "10.0.0.9")).toBe(false);
  });
});
