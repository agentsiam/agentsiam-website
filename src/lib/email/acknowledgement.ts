/**
 * The words of the email that says a website form arrived.
 *
 * Approved by Paul word for word on 23/12/2026, in all three languages. Any change goes back to
 * him first. They sit here and not in the dictionaries because a dictionary string left blank
 * falls back to English without a word; here a missing language does not compile.
 *
 * Nothing a visitor typed goes in, their name included: anybody can put somebody else's address
 * in a form, and this must not carry a stranger's words.
 */

import type { Locale } from "@/i18n/config";
import type { EmailContent } from "./render";

export type AcknowledgementReader = "renter" | "owner";

type Words = {
  /** English only: the heading is the subject, split for the highlight. */
  start?: string;
  marked: string;
  preheader: string;
  body: readonly string[];
};

const WORDS: Record<AcknowledgementReader, Record<Locale, Words>> = {
  renter: {
    en: {
      start: "We have ",
      marked: "your request",
      preheader: "Your request for a home in Chiang Mai has reached us.",
      body: [
        "Hello,",
        "Thank you for writing to AgentSiam. Your request for a home in Chiang Mai has reached us.",
        "A person on our team reads it and replies, usually the same day.",
        "To add something or change your dates, just reply to this email.",
        "AgentSiam",
      ],
    },
    th: {
      marked: "เราได้รับคำขอหาที่พักของคุณแล้วค่ะ",
      preheader: "เราได้รับข้อมูลที่คุณส่งมาเพื่อให้เราช่วยหาที่พักในเชียงใหม่แล้วค่ะ",
      body: [
        "สวัสดีค่ะ",
        "ขอบคุณที่ติดต่อ AgentSiam ค่ะ เราได้รับข้อมูลที่คุณส่งมาเพื่อให้เราช่วยหาที่พักในเชียงใหม่แล้วค่ะ",
        "ทีมงานของเราจะอ่านรายละเอียดและตอบกลับคุณ โดยปกติจะตอบกลับภายในวันเดียวกันค่ะ",
        "หากต้องการแจ้งข้อมูลเพิ่มหรือเปลี่ยนวันเข้าพัก ตอบกลับอีเมลนี้ได้เลยค่ะ",
        "ทีมงาน AgentSiam",
      ],
    },
    zh: {
      marked: "我们已收到您的租房需求",
      preheader: "我们已收到您在清迈的租房需求。",
      body: [
        "您好，",
        "感谢您联系 AgentSiam。我们已收到您在清迈的租房需求。",
        "我们的团队会亲自阅读并回复，通常当天就有答复。",
        "如需补充信息或更改日期，直接回复此邮件即可。",
        "AgentSiam",
      ],
    },
  },
  owner: {
    en: {
      start: "We have ",
      marked: "your enquiry",
      preheader: "Your enquiry about your property has reached us.",
      body: [
        "Hello,",
        "Thank you for writing to AgentSiam. Your enquiry about your property has reached us.",
        "A person on our team reads it and replies, usually the same day and within two working days at the latest.",
        "To add photos or a listing link, just reply to this email.",
        "AgentSiam",
      ],
    },
    th: {
      marked: "เราได้รับเรื่องที่ท่านสอบถามแล้วค่ะ",
      preheader: "เราได้รับเรื่องที่ท่านสอบถามเกี่ยวกับที่พักของท่านแล้วค่ะ",
      body: [
        "สวัสดีค่ะ",
        "ขอบคุณที่ติดต่อ AgentSiam ค่ะ เราได้รับเรื่องที่ท่านสอบถามเกี่ยวกับที่พักของท่านแล้วค่ะ",
        "ทีมงานของเราจะอ่านรายละเอียดและตอบกลับท่าน โดยปกติจะตอบกลับภายในวันเดียวกัน หรืออย่างช้าไม่เกินสองวันทำการค่ะ",
        "หากต้องการส่งรูปภาพหรือลิงก์ประกาศเพิ่มเติม ตอบกลับอีเมลนี้ได้เลยค่ะ",
        "ทีมงาน AgentSiam",
      ],
    },
    zh: {
      marked: "我们已收到您的咨询",
      preheader: "我们已收到您关于房产的咨询。",
      body: [
        "您好，",
        "感谢您联系 AgentSiam。我们已收到您关于房产的咨询。",
        "我们的团队会亲自阅读并回复，通常当天答复，最迟不超过两个工作日。",
        "如需补充照片或房源链接，直接回复此邮件即可。",
        "AgentSiam",
      ],
    },
  },
};

export function acknowledgement(reader: AcknowledgementReader, locale: Locale): EmailContent {
  const words = WORDS[reader][locale];
  return {
    reader,
    locale,
    subject: `${words.start ?? ""}${words.marked}`,
    headingStart: words.start,
    headingMarked: words.marked,
    preheader: words.preheader,
    blocks: words.body.map((text) => ({ type: "paragraph", text })),
  };
}
