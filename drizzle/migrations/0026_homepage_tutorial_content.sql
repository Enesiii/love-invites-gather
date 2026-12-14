CREATE TABLE public.homepage_tutorial_sections (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT true,
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.homepage_tutorial_sections TO anon, authenticated;
GRANT ALL ON public.homepage_tutorial_sections TO service_role;
ALTER TABLE public.homepage_tutorial_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can read enabled homepage tutorial"
ON public.homepage_tutorial_sections FOR SELECT TO anon, authenticated
USING (enabled);

INSERT INTO public.homepage_tutorial_sections (id, enabled, content) VALUES (
  true,
  true,
  $$ {
    "title": {
      "sq": "Si të krijoni ftesën tuaj",
      "sr": "Kako da napravite svoju pozivnicu",
      "tr": "Davetiyenizi nasıl oluşturursunuz",
      "en": "How to Create Your Invitation"
    },
    "subtitle": {
      "sq": "Nga zgjedhja e dizajnit te përgjigjet e mysafirëve — gjithçka në katër hapa të thjeshtë.",
      "sr": "Od izbora dizajna do odgovora gostiju — sve u četiri jednostavna koraka.",
      "tr": "Tasarımı seçmekten misafir yanıtlarına kadar — her şey dört basit adımda.",
      "en": "From choosing a design to receiving guest replies — everything in four simple steps."
    },
    "button": {
      "sq": "Krijo ftesën tënde",
      "sr": "Napravite svoju pozivnicu",
      "tr": "Davetiyenizi oluşturun",
      "en": "Create your invitation"
    },
    "steps": [
      {
        "id": "10000000-0000-4000-8000-000000000001",
        "imagePath": null,
        "text": {
          "sq": { "title": "Zgjidhni dizajnin", "description": "Zgjidhni stilin që tregon historinë tuaj dhe i përshtatet ditës suaj." },
          "sr": { "title": "Izaberite dizajn", "description": "Izaberite stil koji priča vašu priču i odgovara vašem danu." },
          "tr": { "title": "Tasarımınızı seçin", "description": "Hikâyenizi anlatan ve gününüze uyan stili seçin." },
          "en": { "title": "Choose your design", "description": "Choose the style that tells your story and suits your special day." }
        }
      },
      {
        "id": "10000000-0000-4000-8000-000000000002",
        "imagePath": null,
        "text": {
          "sq": { "title": "Shkruani të dhënat", "description": "Shtoni emrat, datën, vendndodhjen dhe mesazhin tuaj personal." },
          "sr": { "title": "Unesite podatke", "description": "Dodajte imena, datum, lokaciju i svoju ličnu poruku." },
          "tr": { "title": "Bilgilerinizi girin", "description": "İsimleri, tarihi, konumu ve kişisel mesajınızı ekleyin." },
          "en": { "title": "Enter your details", "description": "Add your names, date, location and personal message." }
        }
      },
      {
        "id": "10000000-0000-4000-8000-000000000003",
        "imagePath": null,
        "text": {
          "sq": { "title": "Shikoni parapamjen", "description": "Kontrolloni çdo detaj dhe shihni se si do të duket ftesa juaj." },
          "sr": { "title": "Pregledajte pozivnicu", "description": "Proverite svaki detalj i vidite kako će vaša pozivnica izgledati." },
          "tr": { "title": "Davetiyenizi önizleyin", "description": "Her ayrıntıyı kontrol edin ve davetiyenizin nasıl görüneceğini görün." },
          "en": { "title": "Preview your invitation", "description": "Check every detail and see exactly how your invitation will look." }
        }
      },
      {
        "id": "10000000-0000-4000-8000-000000000004",
        "imagePath": null,
        "text": {
          "sq": { "title": "Ndani dhe merrni RSVP", "description": "Dërgojeni lidhjen mysafirëve dhe merrni përgjigjet e tyre në një vend." },
          "sr": { "title": "Podelite i primite RSVP", "description": "Pošaljite link gostima i primite njihove odgovore na jednom mestu." },
          "tr": { "title": "Paylaşın ve LCV alın", "description": "Bağlantıyı misafirlerinize gönderin ve yanıtlarını tek yerde alın." },
          "en": { "title": "Share and receive RSVPs", "description": "Send the link to your guests and receive all their replies in one place." }
        }
      }
    ]
  } $$::jsonb
);

CREATE POLICY "Visitors can read homepage tutorial images"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'homepage-content');