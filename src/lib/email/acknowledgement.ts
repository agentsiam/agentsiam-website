/**
 * The words of the email that says a website form arrived.
 *
 * The Thai is the text Paul supplied, and the English and Chinese are written from it. A change
 * starts in the Thai and goes to him first. No payment terms and no guess at which service an
 * owner wants: it is too early for either. The words sit here and not in the dictionaries because
 * a dictionary string left blank falls back to English without a word; here a missing language
 * does not compile.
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
      start: "We've received ",
      marked: "your home request",
      preheader: "Our team will go through what you sent, then look for homes that match the area, budget and dates you want",
      body: [
        "Hello,",
        "Thank you for asking AgentSiam to help you find a home in Chiang Mai.",
        "Our team will go through what you sent, then look for homes that match the area, budget and dates you want, and give you the price for your stay.",
        "We usually get back to you the same day.",
        "To add something or change your dates, just reply to this email.",
        "The AgentSiam team",
      ],
    },
    th: {
      marked: "เราได้รับข้อมูลที่พักที่คุณกำลังมองหาแล้วครับ",
      preheader: "ทีมงานจะดูรายละเอียดที่คุณส่งมา แล้วช่วยหาที่พักให้ตรงกับทำเล งบประมาณ และช่วงเวลาที่คุณต้องการเข้าพัก",
      body: [
        "สวัสดีครับ",
        "ขอบคุณที่ให้ AgentSiam ช่วยหาที่พักในเชียงใหม่นะครับ",
        "ทีมงานจะดูรายละเอียดที่คุณส่งมา แล้วช่วยหาที่พักให้ตรงกับทำเล งบประมาณ และช่วงเวลาที่คุณต้องการเข้าพัก พร้อมแจ้งราคาสำหรับช่วงที่คุณจะเข้าพักให้พิจารณาครับ",
        "โดยปกติเราจะติดต่อกลับภายในวันเดียวกันครับ",
        "หากอยากแจ้งรายละเอียดเพิ่มเติมหรือเปลี่ยนวันเข้าพัก ตอบกลับอีเมลนี้ได้เลยนะครับ",
        "ทีมงาน AgentSiam",
      ],
    },
    zh: {
      marked: "我们已收到您的找房需求",
      preheader: "我们会先了解您提交的信息，再按您想要的区域、预算和入住时间寻找合适的住处",
      body: [
        "您好，",
        "感谢您让 AgentSiam 协助您在清迈找房。",
        "我们会先了解您提交的信息，再按您想要的区域、预算和入住时间寻找合适的住处，并告知您入住期间的价格，供您考虑。",
        "我们通常当天与您联系。",
        "如需补充信息或更改入住日期，直接回复此邮件即可。",
        "AgentSiam 团队",
      ],
    },
  },
  owner: {
    en: {
      start: "We've received ",
      marked: "your message",
      preheader: "Our team will go through the details you sent",
      body: [
        "Hello,",
        "Thank you for getting in touch with AgentSiam.",
        "Our team will go through the details you sent, then come back to you with what we can help with and which approach is likely to suit your property.",
        "We usually get back to you the same day, and within two working days at the latest.",
        "If you have photos of the property or a rental listing link, just reply to this email with them. They give us a clearer picture, so our advice can be more specific.",
        "The AgentSiam team",
      ],
    },
    th: {
      marked: "AgentSiam ได้รับข้อความของท่านแล้วครับ",
      preheader: "ทีมงานจะดูรายละเอียดที่ท่านส่งมา แล้วติดต่อกลับเพื่อแนะนำว่าเราจะช่วยท่านในเรื่องใดได้บ้าง",
      body: [
        "สวัสดีครับ",
        "ขอบคุณที่ติดต่อ AgentSiam นะครับ",
        "ทีมงานจะดูรายละเอียดที่ท่านส่งมา แล้วติดต่อกลับเพื่อแนะนำว่าเราจะช่วยท่านในเรื่องใดได้บ้าง และแนวทางไหนน่าจะเหมาะกับที่พักของท่านครับ",
        "โดยปกติเราจะติดต่อกลับภายในวันเดียวกัน อย่างช้าไม่เกิน 2 วันทำการครับ",
        "หากมีรูปถ่ายที่พักหรือลิงก์ประกาศให้เช่า สามารถตอบกลับอีเมลนี้พร้อมแนบรูปหรือส่งลิงก์มาได้เลยนะครับ เราจะได้เห็นภาพที่พักชัดขึ้นและให้คำแนะนำได้ตรงจุดมากขึ้นครับ",
        "ทีมงาน AgentSiam",
      ],
    },
    zh: {
      marked: "AgentSiam 已收到您的留言",
      preheader: "我们会先查看您提交的信息，再与您联系",
      body: [
        "您好，",
        "感谢您联系 AgentSiam。",
        "我们会先查看您提交的信息，再与您联系，说明我们可以在哪些方面协助您，以及哪种方案可能更适合您的房产。",
        "我们通常当天与您联系，最迟不超过两个工作日。",
        "如有房产照片或出租房源链接，直接回复此邮件发给我们即可。这样我们能更清楚地了解您的房产，给出更有针对性的建议。",
        "AgentSiam 团队",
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
