# Privacy policy

Tiflisi Launcher is a free, open-source launcher for RedM. This page lists everything it sends over the network and how to turn off the part you don't need. It applies to the launcher built from this repository. [ქართული ვერსია ქვემოთაა.](#კონფიდენციალურობის-პოლიტიკა)

## What the launcher sends, and where

| When | Sent to | What |
|---|---|---|
| The launcher is open | Cfx.re (`frontend.cfx-services.net`) | A normal request for the featured server's details |
| The launcher is open | The featured server's own address | Requests for its public status (players, ping) |
| The server's picture is shown | Wherever the server's owner hosts it | A normal image request |
| At start, every 10 minutes and when the window comes back | GitHub (`github.com`) | A check for a new version, and the download if there is one |
| Every minute while the launcher is open, if the server's owner set it up | The server owner's panel | A normal request for the Gold Members list shown on Home |
| You press Join | The server you join, if it runs the `launcher_check` resource | The launcher version, and which visual mod is in RedM's data folders: none, one the server allows, or unknown files (no file names, no file contents). Server staff use it to see who joined with the launcher, for example for a one-time reward, and to tell allowed visual mods from cheat packs |
| Every minute while the launcher is open, if "Share anonymous launcher stats" is on | The featured server (Tiflisi 1898) | A random install number, the launcher version, its language, and whether RedM is running |
| RedM crashed and you press "Send to staff", or you turned on "Send crash reports automatically". | Tiflisi 1898's crash report server (`crash.tiflisi.cloud`), over HTTPS | One zip: the crash report (launcher and RedM version, your PC's processor, memory, graphics cards and Windows build, the crash message), the end of RedM's log, and RedM's crash files from that session |

The random install number is made on your PC the first time the launcher starts. It is not linked to your name or to any account. Delete the `launcher-id` file in the launcher's data folder and you get a new one.

Like any website, each of these services sees your IP address.

Apart from a crash report you agreed to send, the launcher never sends your name, your in-game name, your Rockstar, Cfx.re or Discord account, your files, or details about your PC.

### What is in a crash report

RedM's crash file (`.dmp`) is a copy of part of the game's memory. It can hold private details, such as your Windows user name, IP addresses or sign-in data, and the launcher can't remove them from it. From the report and the log, the launcher removes Windows user names in folder paths, IP addresses, account ids and anything that looks like a password or token, as far as it can recognise them. The server's staff can open the report. Reports are deleted after 14 days.

## Turning it off

- **Anonymous stats:** Settings → "Share anonymous launcher stats". When it's off, nothing is sent every minute. The installer shows this policy before installing.
- **Crash reports:** off until you agree. Settings → "Send crash reports automatically" turns automatic sending off again.
- **Whole launcher:** server owners who build their own launcher can turn the stats off for everyone with `"usageStats": false` in `config.json`.
- The Join message and the update check are part of joining and updating. If you start RedM yourself instead of using the launcher, neither is sent.

## What stays on your PC

- Settings and the install number: `%APPDATA%\open-redm-launcher`.
- Your name in game: written into RedM's own settings file (`%APPDATA%\CitizenFX\redm.cfg`). The launcher doesn't send it anywhere.
- On first start, if RedM's join links are broken, the launcher repairs them (the same Windows entry RedM writes itself) and says so on the welcome card. Everything else in Tools changes something only when you use it, and switching the game version asks first.

## Other services

The services above have their own privacy policies: Cfx.re (part of Rockstar Games), [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), and the server you play on.

## Questions

Open an issue: <https://github.com/teddyyGO/tiflisi-redm-launcher/issues>

Last changed: 21 December 2026.

---

# კონფიდენციალურობის პოლიტიკა

Tiflisi Launcher უფასო, ღია კოდის ლაუნჩერია RedM-ისთვის. აქ ჩამოთვლილია ყველაფერი, რასაც ის ინტერნეტით აგზავნის, და როგორ გამორთოთ ის, რაც არ გჭირდებათ.

## რას აგზავნის ლაუნჩერი და სად

- **სერვერის მონაცემები:** Cfx.re-დან (`frontend.cfx-services.net`), ჩვეულებრივი მოთხოვნით.
- **სერვერის სტატუსი:** Tiflisi 1898 სერვერის საკუთარ მისამართზე (მოთამაშეები, პინგი).
- **სერვერის სურათები:** იქიდან, სადაც სერვერის მფლობელი ინახავს მათ.
- **განახლებები:** GitHub-ზე (`github.com`) ახალი ვერსიის შემოწმება და ჩამოტვირთვა.
- **Gold წევრები:** სანამ ლაუნჩერი ღიაა, ყოველ წუთში მთავარ გვერდზე ნაჩვენები სია სერვერის მფლობელის პანელიდან (თუ ის დაყენებულია), ჩვეულებრივი მოთხოვნით.
- **შესვლისას:** სერვერს, რომელზეც შედიხართ (თუ მასზე `launcher_check` მუშაობს), ეგზავნება ლაუნჩერის ვერსია და ის, თუ რა ვიზუალური მოდია RedM-ის მონაცემთა საქაღალდეებში: არცერთი, სერვერის მიერ დაშვებული თუ უცნობი ფაილები (ფაილების სახელები და შიგთავსი არ იგზავნება). სერვერის ადმინისტრაცია ხედავს, ვინ შევიდა ლაუნჩერით, მაგალითად ერთჯერადი ბონუსისთვის.
- **ანონიმური სტატისტიკა** (თუ ჩართულია): სანამ ლაუნჩერი ღიაა, ყოველ წუთში რჩეულ სერვერს (Tiflisi 1898) ეგზავნება შემთხვევითი ინსტალაციის ნომერი, ლაუნჩერის ვერსია, მისი ენა და ჩართულია თუ არა RedM.
- **კრაშის ანგარიში** (მხოლოდ თქვენი თანხმობით): როცა RedM გაითიშება და დააჭერთ „ადმინისტრაციისთვის გაგზავნა“, ან ჩართული გაქვთ ავტომატური გაგზავნა, Tiflisi 1898-ის სერვერზე (`crash.tiflisi.cloud`) HTTPS-ით იგზავნება ანგარიში (ვერსიები, პროცესორი, მეხსიერება, ვიდეობარათები, Windows-ის ვერსია, კრაშის ტექსტი), RedM-ის ლოგის ბოლო ნაწილი და კრაშის ფაილები. კრაშის ფაილი თამაშის მეხსიერების ასლია და შეიძლება შეიცავდეს პირად მონაცემებს, მაგალითად Windows-ის მომხმარებლის სახელს, IP მისამართებს ან ავტორიზაციის მონაცემებს. ლაუნჩერი მათ იქიდან ვერ შლის. ანგარიშს სერვერის ადმინისტრაცია ხედავს და ის 14 დღეში იშლება.

შემთხვევითი ინსტალაციის ნომერი თქვენს კომპიუტერზე იქმნება ლაუნჩერის პირველი გაშვებისას. ის არ არის დაკავშირებული თქვენს სახელთან ან რომელიმე ანგარიშთან.

როგორც ნებისმიერი ვებსაიტი, თითოეული ეს სერვისი ხედავს თქვენს IP მისამართს.

თქვენი თანხმობით გაგზავნილი კრაშის ანგარიშის გარდა, ლაუნჩერი არასოდეს აგზავნის თქვენს სახელს, თამაშის სახელს, Rockstar-ის, Cfx.re-ის ან Discord-ის ანგარიშს, თქვენს ფაილებს ან კომპიუტერის მონაცემებს.

## როგორ გამოვრთოთ

- **ანონიმური სტატისტიკა:** პარამეტრები → „ანონიმური სტატისტიკის გაზიარება“. გამორთვის შემდეგ ყოველწუთიერად აღარაფერი იგზავნება. ინსტალერი ამ პოლიტიკას ინსტალაციამდე აჩვენებს.
- **კრაშის ანგარიშები:** გამორთულია, სანამ არ დათანხმდებით. ავტომატური გაგზავნა ისევ ითიშება აქ: პარამეტრები → „კრაშის ანგარიშების ავტომატური გაგზავნა“.
- შესვლის შეტყობინება და განახლების შემოწმება შესვლისა და განახლების ნაწილია. თუ RedM-ს თავად გაუშვებთ, არცერთი არ იგზავნება.

## რა რჩება თქვენს კომპიუტერზე

- პარამეტრები და ინსტალაციის ნომერი: `%APPDATA%\open-redm-launcher`.
- თამაშის სახელი იწერება RedM-ის საკუთარ პარამეტრების ფაილში (`%APPDATA%\CitizenFX\redm.cfg`). ლაუნჩერი მას არსად აგზავნის.
- პირველი გაშვებისას, თუ RedM-ის შესვლის ბმულები გაფუჭებულია, ლაუნჩერი აღადგენს მათ და ამას მისასალმებელ ბარათზე წერს. ხელსაწყოები დანარჩენს მხოლოდ მაშინ ცვლის, როცა თავად იყენებთ, ხოლო თამაშის ვერსიის შეცვლამდე გეკითხებათ.

## კითხვები

<https://github.com/teddyyGO/tiflisi-redm-launcher/issues>
