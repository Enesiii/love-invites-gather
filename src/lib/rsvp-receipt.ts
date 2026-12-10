import type { Lang } from "@/lib/i18n";

export const rsvpReceiptTexts: Record<Lang, { title: string; description: string; checking: string; retry: string; update: string }> = {
  sq: { title: "❤️ Faleminderit që na njoftuat!", description: "Përgjigjja juaj është regjistruar me sukses. Ju falënderojmë për kohën dhe vëmendjen tuaj!", checking: "Duke kontrolluar përgjigjen…", retry: "Provo përsëri", update: "Ndrysho përgjigjen" },
  sr: { title: "❤️ Hvala vam na odgovoru!", description: "Vaš odgovor je uspešno zabeležen. Hvala vam na izdvojenom vremenu i pažnji!", checking: "Proveravamo odgovor…", retry: "Pokušajte ponovo", update: "Izmenite odgovor" },
  tr: { title: "❤️ Yanıtınız için teşekkür ederiz!", description: "Yanıtınız başarıyla kaydedildi. Zaman ayırdığınız ve ilginiz için teşekkür ederiz!", checking: "Yanıt kontrol ediliyor…", retry: "Tekrar deneyin", update: "Yanıtı değiştir" },
  en: { title: "❤️ Thank you for letting us know!", description: "Your response has been successfully recorded. We appreciate your time and consideration!", checking: "Checking your response…", retry: "Try again", update: "Change my response" },
};