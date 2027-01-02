'use strict';

const languages = Object.freeze({
  ru:'Русский', en:'English', es:'Español', fr:'Français', de:'Deutsch',
  pt:'Português', zh:'简体中文', ja:'日本語', hi:'हिन्दी', ar:'العربية'
});

const defaultLanguage = 'en';
// The first column contains the Russian keys. Other columns follow languages.
const codes = Object.keys(languages);
const rows = [
  ['{n} квартал','Q{n}','Trimestre {n}','Trimestre {n}','{n}. Quartal','{n}º trimestre','第{n}季度','第{n}四半期','तिमाही {n}','الربع {n}'],
  ['Предыдущий квартал','Previous quarter','Trimestre anterior','Trimestre précédent','Vorheriges Quartal','Trimestre anterior','上一季度','前の四半期','पिछली तिमाही','الربع السابق'],
  ['Следующий квартал','Next quarter','Trimestre siguiente','Trimestre suivant','Nächstes Quartal','Próximo trimestre','下一季度','次の四半期','अगली तिमाही','الربع التالي'],
  ["Статистика","Statistics","Estadísticas","Statistiques","Statistik","Estatísticas","统计","統計","आँकड़े","الإحصاءات"],
  ["Вставить статистику","Insert focus report","Insertar estadísticas","Insérer les statistiques","Statistik einfügen","Inserir estatísticas","插入统计","統計を挿入","आँकड़े डालें","إدراج الإحصاءات"],
  ["День","Day","Día","Jour","Tag","Dia","日","日","दिन","يوم"],
  ["Неделя","Week","Semana","Semaine","Woche","Semana","周","週","सप्ताह","أسبوع"],
  ["Месяц","Month","Mes","Mois","Monat","Mês","月","月","महीना","شهر"],
  ["Сегодня","Today","Hoy","Aujourd’hui","Heute","Hoje","今天","今日","आज","اليوم"],
  ["Назад","Previous","Anterior","Précédent","Zurück","Anterior","上一页","前へ","पिछला","السابق"],
  ["Вперёд","Next","Siguiente","Suivant","Weiter","Próximo","下一页","次へ","अगला","التالي"],
  ["История","History","Historial","Historique","Verlauf","Histórico","历史","履歴","इतिहास","السجل"],
  ["Тепловая карта","Focus heatmap","Mapa de actividad","Carte d’activité","Aktivitätskarte","Mapa de atividade","专注热力图","ヒートマップ","हीटमैप","خريطة النشاط"],
  ["Задачи","Tasks","Tareas","Tâches","Aufgaben","Tarefas","任务","タスク","कार्य","المهام"],
  ["Помодоро","Pomodoros","Pomodoros","Pomodoros","Pomodoros","Pomodoros","番茄钟","ポモドーロ","पोमोडोरो","بومودورو"],
  ["Цель на день","Daily goal","Meta diaria","Objectif quotidien","Tagesziel","Meta diária","每日目标","毎日の目標","दैनिक लक्ष्य","الهدف اليومي"],
  ["Без задачи","No task","Sin tarea","Sans tâche","Ohne Aufgabe","Sem tarefa","无任务","タスクなし","बिना कार्य","بدون مهمة"],
  ["Нет завершённых интервалов","No completed focus sessions","Sin sesiones completadas","Aucune session terminée","Keine abgeschlossenen Einheiten","Nenhuma sessão concluída","没有已完成的专注记录","完了したセッションはありません","कोई सत्र पूरा नहीं हुआ","لا توجد جلسات مكتملة"],
  ["Показать ещё","Show more","Ver más","Voir plus","Mehr anzeigen","Mostrar mais","显示更多","もっと見る","और दिखाएँ","عرض المزيد"],
  ["Проверьте дату и период","Check the date and period","Revisa la fecha y el período","Vérifiez la date et la période","Datum und Zeitraum prüfen","Verifique a data e o período","请检查日期和时段","日付と期間を確認してください","तारीख और अवधि जाँचें","تحقق من التاريخ والفترة"],
  ["Статистика и дневник","Statistics and daily notes","Estadísticas y diario","Statistiques et journal","Statistik und Tagesnotizen","Estatísticas e diário","统计与日记","統計とデイリーノート","आँकड़े और डायरी","الإحصاءات واليوميات"],
  ["Формат имени","Filename format","Formato de nombre","Format du nom","Dateinamensformat","Formato do nome","文件名格式","ファイル名の形式","फ़ाइल नाम का प्रारूप","تنسيق اسم الملف"],
  ["Вставьте отчёт через палитру команд","Insert a focus report from the command palette","Inserta el informe desde la paleta de comandos","Insérez le rapport via la palette de commandes","Bericht über die Befehlspalette einfügen","Insira o relatório pela paleta de comandos","从命令面板插入统计","コマンドパレットから統計を挿入","कमांड पैलेट से रिपोर्ट डालें","أدرج التقرير من لوحة الأوامر"],
  ["Записывать свойства","Write to properties","Escribir en propiedades","Écrire dans les propriétés","In Eigenschaften schreiben","Gravar nas propriedades","写入属性","プロパティに書き込む","गुणों में लिखें","الكتابة في الخصائص"],
  ["Папка дневника","Daily notes folder","Carpeta del diario","Dossier du journal","Ordner für Tagesnotizen","Pasta do diário","日记文件夹","日記フォルダ","डायरी फ़ोल्डर","مجلد اليوميات"],
  ["Время работы","Focus time","Tiempo de trabajo","Temps de travail","Fokuszeit","Tempo de foco","专注时长","集中時間","कार्य समय","وقت التركيز"],
  ["Записывать в часах","Save in hours","Guardar en horas","Enregistrer en heures","In Stunden speichern","Salvar em horas","按小时保存","時間単位で保存","घंटों में सहेजें","حفظ بالساعات"],
  ["Только существующие заметки. Пустая папка — всё хранилище.","Existing notes only. Leave the folder blank to search the vault.","Solo notas existentes. Deja la carpeta vacía para buscar en toda la bóveda.","Notes existantes uniquement. Laissez le dossier vide pour chercher partout.","Nur vorhandene Notizen. Leer lassen, um im ganzen Vault zu suchen.","Apenas notas existentes. Deixe a pasta em branco para pesquisar no cofre.","仅限已有笔记。留空以搜索整个仓库。","既存のノートのみ。空欄で保管庫全体を検索します。","केवल मौजूदा नोट। पूरे वॉल्ट के लिए फ़ोल्डर खाली रखें।","الملاحظات الموجودة فقط. اترك المجلد فارغًا للبحث في الخزنة."],
  ["Проверьте имя заметки, папку и значения свойств.","Check the note name, folder and property values.","Revisa el nombre, la carpeta y los valores.","Vérifiez le nom, le dossier et les propriétés.","Notizname, Ordner und Werte prüfen.","Verifique o nome, a pasta e os valores.","请检查笔记名、文件夹和属性值。","ノート名、フォルダ、プロパティの値を確認してください。","नोट का नाम, फ़ोल्डर और मान जाँचें।","تحقق من الاسم والمجلد وقيم الخصائص."],
  ["Проверьте цель (1–100), дату, папку и имена свойств.","Check the goal (1–100), date format, folder and property names.","Revisa la meta (1–100), el formato, la carpeta y las propiedades.","Vérifiez l’objectif (1–100), la date, le dossier et les propriétés.","Ziel (1–100), Datum, Ordner und Eigenschaften prüfen.","Verifique a meta (1–100), a data, a pasta e as propriedades.","请检查目标 (1–100)、日期、文件夹和属性名称。","目標 (1–100)、日付、フォルダ、プロパティ名を確認してください。","लक्ष्य (1–100), तारीख, फ़ोल्डर और गुण जाँचें।","تحقق من الهدف (1–100) والتاريخ والمجلد وأسماء الخصائص."],
  ['Добавить 5 минут','Add 5 minutes','Añadir 5 minutos','Ajouter 5 minutes','5 Minuten hinzufügen','Adicionar 5 minutos','增加 5 分钟','5分追加','5 मिनट जोड़ें','إضافة 5 دقائق'],
  ['Начать задачу под курсором','Start timer for task under cursor','Iniciar tarea bajo el cursor','Démarrer la tâche sous le curseur','Aufgabe am Cursor starten','Iniciar tarefa sob o cursor','开始光标所在任务','カーソル位置のタスクを開始','कर्सर वाला कार्य शुरू करें','بدء المهمة عند المؤشر'],
  ['Пресет','Preset','Perfil','Préréglage','Profil','Perfil','预设','プリセット','प्रीसेट','نمط'],
  ['Вручную','Custom','Personalizado','Personnalisé','Eigene Werte','Personalizado','自定义','カスタム','कस्टम','مخصص'],
  ['Добавить пресет','Add preset','Añadir perfil','Ajouter un préréglage','Profil hinzufügen','Adicionar perfil','添加预设','プリセットを追加','प्रीसेट जोड़ें','إضافة نمط'],
  ['Удалить пресет','Delete preset','Eliminar perfil','Supprimer le préréglage','Profil löschen','Excluir perfil','删除预设','プリセットを削除','प्रीसेट हटाएँ','حذف النمط'],
  ['После работы','After focus','Tras el trabajo','Après le travail','Nach Fokus','Após o foco','专注结束','作業終了時','काम के बाद','بعد العمل'],
  ['После отдыха','After break','Tras la pausa','Après la pause','Nach Pause','Após a pausa','休息结束','休憩終了時','विराम के बाद','بعد الاستراحة'],
  ['Тот же','Same sound','El mismo','Identique','Wie oben','Mesmo som','相同提示音','同じ音','वही ध्वनि','نفس الصوت'],
  ['Тема','Theme','Tema','Thème','Design','Tema','主题','テーマ','थीम','السمة'],
  ['Анимации','Animations','Animaciones','Animations','Animationen','Animações','动画','アニメーション','ऐनिमेशन','الحركات'],
  // Timer and breaks
  ['Авторежим','Auto mode','Modo automático','Mode automatique','Automatikmodus','Modo automático','自动模式','自動モード','ऑटो मोड','الوضع التلقائي'],
  ['Автоматически начинать следующий интервал','Start the next interval automatically','Iniciar el siguiente intervalo automáticamente','Démarrer automatiquement le prochain intervalle','Nächstes Intervall automatisch starten','Iniciar o próximo intervalo automaticamente','自动开始下一个时段','次の区間を自動で開始','अगला अंतराल अपने आप शुरू करें','بدء الفترة التالية تلقائيًا'],
  ['Фокус','Focus','Enfoque','Concentration','Fokus','Foco','专注','集中','फ़ोकस','تركيز'],
  ['Перерыв','Break','Descanso','Pause','Pause','Pausa','休息','休憩','विराम','استراحة'],
  ['Длинный перерыв','Long break','Descanso largo','Pause longue','Lange Pause','Pausa longa','长休息','長い休憩','लंबा विराम','استراحة طويلة'],
  ['Работа','Work','Trabajo','Travail','Arbeit','Trabalho','工作','作業','काम','العمل'],
  ['Короткий отдых','Short break','Descanso corto','Pause courte','Kurze Pause','Pausa curta','短休息','短い休憩','छोटा विराम','استراحة قصيرة'],
  ['Длинный отдых','Long break','Descanso largo','Pause longue','Lange Pause','Pausa longa','长休息','長い休憩','लंबा विराम','استراحة طويلة'],
  ['Сессий в цикле','Sessions this cycle','Sesiones del ciclo','Sessions du cycle','Sitzungen im Zyklus','Sessões no ciclo','本轮专注次数','このサイクルの完了数','इस चक्र के सत्र','الجلسات في الدورة'],
  ['из','of','de','sur','von','de','/','/','/','من'],
  ['мин','min','min','min','Min.','min','分钟','分','मिनट','د'],
  ['в минутах','in minutes','en minutos','en minutes','in Minuten','em minutos','（分钟）','（分）','मिनटों में','بالدقائق'],
  ['Начать','Start','Iniciar','Démarrer','Starten','Iniciar','开始','開始','शुरू करें','بدء'],
  ['Пауза','Pause','Pausar','Pause','Pause','Pausar','暂停','一時停止','रोकें','إيقاف مؤقت'],
  ['Продолжить','Resume','Reanudar','Reprendre','Fortsetzen','Retomar','继续','再開','जारी रखें','استئناف'],
  ['Завершить','End','Finalizar','Terminer','Beenden','Encerrar','结束','終了','समाप्त करें','إنهاء'],
  ['Завершить сессию','End session','Finalizar sesión','Terminer la session','Sitzung beenden','Encerrar sessão','结束本次计时','セッションを終了','सत्र समाप्त करें','إنهاء الجلسة'],
  ['Завершить сессию и сбросить цикл?','End the session and reset the cycle?','¿Finalizar la sesión y reiniciar el ciclo?','Terminer la session et réinitialiser le cycle ?','Sitzung beenden und Zyklus zurücksetzen?','Encerrar a sessão e reiniciar o ciclo?','结束本次计时并重置循环？','セッションを終了してサイクルをリセットしますか？','सत्र समाप्त करके चक्र रीसेट करें?','هل تريد إنهاء الجلسة وإعادة ضبط الدورة؟'],
  ['К фокусу','Skip break','Omitir descanso','Passer la pause','Pause überspringen','Pular pausa','跳过休息','休憩をスキップ','विराम छोड़ें','تخطي الاستراحة'],
  ['Сбросить интервал','Reset interval','Reiniciar intervalo','Réinitialiser l’intervalle','Intervall zurücksetzen','Reiniciar intervalo','重置当前时段','タイマーをリセット','समय रीसेट करें','إعادة ضبط المؤقت'],
  ['Фокус завершён.','Focus session complete.','Sesión de enfoque terminada.','Session de concentration terminée.','Fokuszeit beendet.','Sessão de foco concluída.','专注结束。','集中時間が終わりました。','फ़ोकस सत्र पूरा हुआ।','انتهت جلسة التركيز.'],
  ['Отдых окончен. Можно начать фокус.','Break over. Ready to focus.','Fin del descanso. Ya puedes concentrarte.','Pause terminée. Vous pouvez reprendre le travail.','Pause beendet. Bereit für die nächste Fokuszeit.','Fim da pausa. Você já pode voltar ao foco.','休息结束，可以开始专注了。','休憩が終わりました。集中を再開できます。','विराम पूरा हुआ। अब फ़ोकस शुरू कर सकते हैं।','انتهت الاستراحة. يمكنك بدء جلسة تركيز جديدة.'],

  // Window and command palette
  ['Показать таймер','Show timer','Mostrar temporizador','Afficher le minuteur','Timer anzeigen','Mostrar temporizador','显示计时器','タイマーを表示','टाइमर दिखाएँ','إظهار المؤقت'],
  ['Старт или пауза','Start or pause','Iniciar o pausar','Démarrer ou mettre en pause','Starten oder pausieren','Iniciar ou pausar','开始或暂停','開始または一時停止','शुरू करें या रोकें','بدء أو إيقاف مؤقت'],
  ['Развернуть таймер','Expand timer','Ampliar temporizador','Agrandir le minuteur','Timer ausklappen','Expandir temporizador','展开计时器','タイマーを展開','टाइमर बड़ा करें','توسيع المؤقت'],
  ['Развернуть','Expand','Ampliar','Agrandir','Ausklappen','Expandir','展开','展開','बड़ा करें','توسيع'],
  ['Свернуть','Minimize','Minimizar','Réduire','Einklappen','Minimizar','收起','折りたたむ','छोटा करें','تصغير'],
  ['Положение таймера','Timer position','Posición del temporizador','Position du minuteur','Timerposition','Posição do temporizador','计时器位置','タイマーの位置','टाइमर की जगह','موضع المؤقت'],
  ['Вернуть в правый нижний угол','Move back to bottom right','Volver a la esquina inferior derecha','Replacer en bas à droite','Zurück nach rechts unten','Voltar ao canto inferior direito','移回右下角','右下に戻す','नीचे दाएँ कोने में वापस ले जाएँ','إعادة المؤقت إلى أسفل اليمين'],
  ['Не удалось сохранить таймер','Could not save timer','No se pudo guardar el temporizador','Impossible d’enregistrer le minuteur','Timer konnte nicht gespeichert werden','Não foi possível salvar o temporizador','无法保存计时器','タイマーを保存できませんでした','टाइमर सेव नहीं हो सका','تعذر حفظ المؤقت'],

  // Optional task selection
  ['Выбрать задачу','Choose a task','Elegir tarea','Choisir une tâche','Aufgabe auswählen','Escolher tarefa','选择任务','タスクを選択','कार्य चुनें','اختيار مهمة'],
  ['Выбрать задачу под курсором','Select task at cursor','Elegir tarea bajo el cursor','Choisir la tâche sous le curseur','Aufgabe an der Cursorposition auswählen','Escolher tarefa sob o cursor','选择光标所在行的任务','カーソル位置のタスクを選択','कर्सर वाली पंक्ति का कार्य चुनें','اختيار المهمة عند المؤشر'],
  ['Поставьте курсор на строку «- [ ] Задача»','Place the cursor on a line like “- [ ] Task”','Coloca el cursor en una línea como «- [ ] Tarea»','Placez le curseur sur une ligne comme « - [ ] Tâche »','Setze den Cursor in eine Zeile wie „- [ ] Aufgabe“','Coloque o cursor em uma linha como “- [ ] Tarefa”','请将光标放在“- [ ] 任务”这样的行上','「- [ ] タスク」のような行にカーソルを置いてください','कर्सर “- [ ] कार्य” जैसी पंक्ति पर रखें','ضع المؤشر على سطر مثل «\u2066- [ ] مهمة\u2069»'],
  ['Чтобы выбрать задачу, завершите текущую сессию кнопкой ■.','Press ■ to end the current session before choosing a task.','Pulsa ■ para finalizar la sesión antes de elegir una tarea.','Appuyez sur ■ pour terminer la session avant de choisir une tâche.','Beende die aktuelle Sitzung mit ■, um eine Aufgabe auszuwählen.','Pressione ■ para encerrar a sessão antes de escolher uma tarefa.','请先按 ■ 结束当前计时，再选择任务。','■ で現在のセッションを終了してからタスクを選択してください。','कार्य चुनने से पहले ■ दबाकर मौजूदा सत्र समाप्त करें।','لاختيار مهمة، أنهِ الجلسة الحالية بالضغط على ■.'],
  ['Задача без названия','Untitled task','Tarea sin título','Tâche sans titre','Unbenannte Aufgabe','Tarefa sem título','未命名任务','無題のタスク','बिना शीर्षक का कार्य','مهمة بلا عنوان'],
  ['К задаче','Go to task','Ir a la tarea','Aller à la tâche','Zur Aufgabe','Ir para a tarefa','转到任务','タスクに移動','कार्य पर जाएँ','الانتقال إلى المهمة'],
  ['стр.','line','línea','ligne','Zeile','linha','行','行','पंक्ति','السطر'],
  ['Найти в заметке','Search this note','Buscar en la nota','Rechercher dans la note','In Notiz suchen','Buscar nesta nota','在笔记中查找','ノート内を検索','नोट में खोजें','بحث في الملاحظة'],
  ['Совпадений нет','No matches','Sin coincidencias','Aucun résultat','Keine Treffer','Nenhum resultado','无匹配项','該当なし','कोई मिलान नहीं मिला','لا توجد نتائج'],
  ['Заметка не найдена','Note not found','No se encontró la nota','Note introuvable','Notiz nicht gefunden','Nota não encontrada','找不到笔记','ノートが見つかりません','नोट नहीं मिला','لم يتم العثور على الملاحظة'],
  ['Не удалось открыть заметку','Could not open note','No se pudo abrir la nota','Impossible d’ouvrir la note','Notiz konnte nicht geöffnet werden','Não foi possível abrir a nota','无法打开笔记','ノートを開けませんでした','नोट नहीं खुल सका','تعذر فتح الملاحظة'],
  ['Отметить выполненной','Mark task as done','Marcar como completada','Marquer comme terminée','Als erledigt markieren','Marcar como concluída','标记为完成','完了にする','कार्य पूरा चिह्नित करें','وضع علامة مكتملة'],
  ['Проверьте исходную задачу в заметке.','Check the original task in the note.','Revisa la tarea original en la nota.','Vérifiez la tâche dans la note.','Ursprüngliche Aufgabe in der Notiz prüfen.','Confira a tarefa na nota original.','请检查笔记中的原任务。','ノートの元のタスクを確認してください。','नोट में मूल कार्य देखें।','تحقق من المهمة الأصلية في الملاحظة.'],
  ['Не удалось отметить задачу в заметке.','Could not mark the task as done.','No se pudo completar la tarea.','Impossible de terminer la tâche.','Aufgabe konnte nicht abgehakt werden.','Não foi possível concluir a tarefa.','无法完成该任务。','タスクを完了にできませんでした。','कार्य को पूरा चिह्नित नहीं कर सके।','تعذر تعليم المهمة كمكتملة.'],

  // Settings
  ['Настройки','Settings','Ajustes','Paramètres','Einstellungen','Configurações','设置','設定','सेटिंग्स','الإعدادات'],
  ['Язык','Language','Idioma','Langue','Sprache','Idioma','语言','言語','भाषा','اللغة'],
  ['Интервалы','Intervals','Intervalos','Intervalles','Intervalle','Intervalos','时长','時間設定','समयावधि','الفترات'],
  ['Настроить интервалы','Set intervals','Ajustar intervalos','Régler les intervalles','Intervalle einstellen','Ajustar intervalos','设置时长','時間を設定','समय तय करें','ضبط الفترات'],
  ['Длительность в минутах. Начатый интервал сохранит прежнюю длительность до сброса.','Durations are in minutes. An interval already started keeps its original length until reset.','Duración en minutos. El intervalo en curso conserva su duración original hasta que lo reinicies.','Durées en minutes. L’intervalle en cours conserve sa durée initiale jusqu’à sa réinitialisation.','Dauer in Minuten. Ein laufendes Intervall behält seine Dauer bis zum Zurücksetzen.','Duração em minutos. O intervalo em andamento mantém a duração original até ser reiniciado.','时长以分钟为单位。已开始的时段在重置前保持原时长。','単位は分です。開始済みのタイマーはリセットするまで元の長さを維持します。','समय मिनटों में है। चालू अवधि रीसेट करने तक पहले जैसी रहेगी।','المدة بالدقائق. تحتفظ الفترة الحالية بمدتها الأصلية حتى تعيد ضبطها.'],
  ['Введите целое число от 1 до 180','Enter a whole number from 1 to 180','Introduce un número entero del 1 al 180','Saisissez un nombre entier entre 1 et 180','Gib eine ganze Zahl von 1 bis 180 ein','Digite um número inteiro de 1 a 180','请输入 1 到 180 之间的整数','1〜180 の整数を入力してください','1 से 180 तक कोई पूर्णांक डालें','أدخل عددًا صحيحًا من 1 إلى 180'],
  ['Введите целые числа от 1 до 180 минут.','Enter whole minutes from 1 to 180.','Introduce minutos enteros del 1 al 180.','Saisissez des durées entières de 1 à 180 minutes.','Gib 1 bis 180 ganze Minuten ein.','Digite minutos inteiros de 1 a 180.','请输入 1 至 180 的整数分钟数。','1〜180 分の整数を入力してください。','1 से 180 तक पूरे मिनट डालें।','أدخل عدد الدقائق بأعداد صحيحة من 1 إلى 180.'],
  ['Текущий интервал останется без изменений.','The current interval will stay the same.','El intervalo actual no cambiará.','L’intervalle en cours restera inchangé.','Das aktuelle Intervall bleibt unverändert.','O intervalo atual não mudará.','当前时段将保持不变。','現在のタイマーの長さは変わりません。','मौजूदा अवधि नहीं बदलेगी।','لن تتغير مدة الفترة الحالية.'],
  ['Отмена','Cancel','Cancelar','Annuler','Abbrechen','Cancelar','取消','キャンセル','रद्द करें','إلغاء'],
  ['Сохранить','Save','Guardar','Enregistrer','Speichern','Salvar','保存','保存','सेव करें','حفظ'],
  ['Сохранить настройки','Save settings','Guardar ajustes','Enregistrer les paramètres','Einstellungen speichern','Salvar configurações','保存设置','設定を保存','सेटिंग्स सेव करें','حفظ الإعدادات'],
  ['Закрыть без сохранения','Close without saving','Cerrar sin guardar','Fermer sans enregistrer','Ohne Speichern schließen','Fechar sem salvar','不保存并关闭','保存せずに閉じる','बिना सेव किए बंद करें','إغلاق دون حفظ'],

  // Alerts and custom audio
  ['Стекло','Glass','Cristal','Verre','Glas','Vidro','玻璃','ガラス','काँच','زجاج'],
  ['Капля','Drop','Gota','Goutte','Tropfen','Gota','水滴','しずく','बूँद','قطرة'],
  ['Подъём','Rise','Ascenso','Montée','Anstieg','Subida','升调','上昇','आरोह','صعود'],
  ['Импульс','Pulse','Pulso','Impulsion','Impuls','Pulso','脉冲','パルス','स्पंदन','نبضة'],
  ['До 5 МБ, первые 15 секунд','Up to 5 MB, first 15 seconds','Hasta 5 MB, primeros 15 segundos','5 Mo max., 15 premières secondes','Bis 5 MB, erste 15 Sekunden','Até 5 MB, primeiros 15 segundos','最大 5 MB，前 15 秒','5 MB まで、先頭 15 秒','5 MB तक, पहले 15 सेकंड','حتى 5 ميغابايت، أول 15 ثانية'],
  ['Звук таймера','Timer sound','Sonido del temporizador','Son du minuteur','Timerton','Som do temporizador','计时提示音','タイマー音','टाइमर की ध्वनि','صوت المؤقت'],
  ['Без звука','Silent','Silencio','Silencieux','Lautlos','Sem som','静音','消音','मौन','صامت'],
  ['Свой звук','Custom sound','Sonido propio','Son personnalisé','Eigener Ton','Som personalizado','自定义提示音','カスタム音','अपनी ध्वनि','صوت مخصص'],
  ['Добавить звук','Add sound','Añadir sonido','Ajouter un son','Ton hinzufügen','Adicionar som','添加提示音','音を追加','ध्वनि जोड़ें','إضافة صوت'],
  ['Прослушать','Preview','Escuchar','Écouter','Anhören','Ouvir','试听','試聴','सुनें','معاينة الصوت'],
  ['Остановить','Stop','Detener','Arrêter','Stoppen','Parar','停止','停止','बंद करें','إيقاف'],
  ['Удалить свой звук','Remove custom sound','Quitar sonido propio','Retirer le son personnalisé','Eigenen Ton entfernen','Remover som personalizado','移除自定义提示音','カスタム音を削除','अपनी ध्वनि हटाएँ','إزالة الصوت المخصص'],
  ['Не удалось воспроизвести звук','Could not play sound','No se pudo reproducir el sonido','Impossible de lire le son','Ton konnte nicht abgespielt werden','Não foi possível reproduzir o som','无法播放提示音','音を再生できませんでした','ध्वनि नहीं चल सकी','تعذر تشغيل الصوت'],
  ['Выберите аудиофайл до 5 МБ','Choose an audio file up to 5 MB','Elige un archivo de audio de hasta 5 MB','Choisissez un fichier audio de 5 Mo maximum','Wähle eine Audiodatei bis 5 MB aus','Escolha um arquivo de áudio de até 5 MB','请选择不超过 5 MB 的音频文件','5 MB 以下の音声ファイルを選択してください','5 MB तक की ऑडियो फ़ाइल चुनें','اختر ملفًا صوتيًا لا يتجاوز حجمه 5 ميغابايت'],
  ['Не удалось прочитать аудиофайл','Could not read audio file','No se pudo leer el archivo de audio','Impossible de lire le fichier audio','Audiodatei konnte nicht gelesen werden','Não foi possível ler o arquivo de áudio','无法读取音频文件','音声ファイルを読み込めませんでした','ऑडियो फ़ाइल पढ़ी नहीं जा सकी','تعذرت قراءة الملف الصوتي'],
  ['Сигнал в конце работы и отдыха','Play an alert after work and breaks','Avisar al terminar el trabajo y los descansos','Sonner à la fin du travail et des pauses','Signal nach Arbeit und Pausen','Tocar ao fim do trabalho e das pausas','在工作和休息结束时提示','作業と休憩の終了時に通知','काम और विराम के अंत में ध्वनि बजाएँ','تنبيه عند انتهاء العمل والاستراحة'],
  ['Заменить звук','Replace sound','Cambiar sonido','Remplacer le son','Ton ersetzen','Trocar som','更换提示音','音を変更','ध्वनि बदलें','استبدال الصوت'],
  ['Громкость','Volume','Volumen','Volume','Lautstärke','Volume','音量','音量','वॉल्यूम','مستوى الصوت'],
  ['Сигнал','Alert','Aviso','Alerte','Signal','Alerta','提示音','通知音','संकेत','تنبيه'],
  ['Звук','Sound','Sonido','Son','Ton','Som','声音','サウンド','ध्वनि','الصوت']
];

rows.push(...require('./extra.lang.json'),...require('./planner.lang.json'),...require('./history.lang.json'));
const dictionary = new Map(rows.map(row => [row[0], row]));
function translate(language,key) {
  const row = dictionary.get(key);
  return row?.[codes.indexOf(language)] || row?.[codes.indexOf(defaultLanguage)] || key;
}

module.exports = {languages,translate,defaultLanguage};
