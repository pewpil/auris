import { describe, expect, it } from "vitest";
import { isLocalNetworkAddress } from "./network";

describe("isLocalNetworkAddress", () => {
  it("accepts loopback addresses", () => {
    expect(isLocalNetworkAddress("127.0.0.1")).toBe(true);
    expect(isLocalNetworkAddress("127.8.4.2")).toBe(true);
    expect(isLocalNetworkAddress("::1")).toBe(true);
    expect(isLocalNetworkAddress("::ffff:127.0.0.1")).toBe(true);
  });

  it("accepts private and link-local IPv4 ranges", () => {
    expect(isLocalNetworkAddress("10.0.0.5")).toBe(true);
    expect(isLocalNetworkAddress("10.255.255.255")).toBe(true);
    expect(isLocalNetworkAddress("172.16.0.1")).toBe(true);
    expect(isLocalNetworkAddress("172.31.255.254")).toBe(true);
    expect(isLocalNetworkAddress("192.168.1.20")).toBe(true);
    expect(isLocalNetworkAddress("169.254.10.3")).toBe(true);
  });

  it("accepts IPv6 unique-local and link-local addresses", () => {
    expect(isLocalNetworkAddress("fd12:3456:789a::1")).toBe(true);
    expect(isLocalNetworkAddress("fc00::1")).toBe(true);
    expect(isLocalNetworkAddress("fe80::1")).toBe(true);
    expect(isLocalNetworkAddress("fe80::1%eth0")).toBe(true);
    expect(isLocalNetworkAddress("::ffff:192.168.0.10")).toBe(true);
  });

  it("rejects public IPv4 addresses", () => {
    expect(isLocalNetworkAddress("8.8.8.8")).toBe(false);
    expect(isLocalNetworkAddress("172.32.0.1")).toBe(false);
    expect(isLocalNetworkAddress("192.169.0.1")).toBe(false);
    expect(isLocalNetworkAddress("11.0.0.1")).toBe(false);
  });

  it("rejects public IPv6 addresses", () => {
    expect(isLocalNetworkAddress("2001:db8::1")).toBe(false);
    expect(isLocalNetworkAddress("2606:4700:4700::1111")).toBe(false);
  });

  it("rejects missing and malformed addresses", () => {
    expect(isLocalNetworkAddress(undefined)).toBe(false);
    expect(isLocalNetworkAddress("")).toBe(false);
    expect(isLocalNetworkAddress("0.0.0.0")).toBe(false);
    expect(isLocalNetworkAddress("::")).toBe(false);
    expect(isLocalNetworkAddress("not-an-address")).toBe(false);
    expect(isLocalNetworkAddress("192.168.1")).toBe(false);
    expect(isLocalNetworkAddress("192.168.1.256")).toBe(false);
    expect(isLocalNetworkAddress("192.168.01.1")).toBe(false);
  });
});
