import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { detailsTranscript, parseDetails } from "@/lib/order-details";

describe("order details from a chat", () => {
  it("keeps the IC number in the transcript", () => {
    const t = detailsTranscript([{ fromMe: false, text: "IC 900101-14-5677", at: new Date() }]);
    expect(t).toBe("Customer: IC 900101-14-5677");
  });
  it("reads every field and blanks missing or wrong ones", () => {
    expect(parseDetails('{"name":" Ali ","idNumber":"900101145677","email":5}')).toEqual({
      name: "Ali",
      idNumber: "900101145677",
      email: "",
      address: "",
      package: "",
      installDate: "",
    });
  });
  it("gives null for text that is not JSON", () => {
    expect(parseDetails("sorry")).toBeNull();
  });
});
