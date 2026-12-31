import type { GoalCourse } from '../data/goalCourses';

export const playingJa: GoalCourse[] = [
  {
    id: 'improv',
    title: 'アドリブ入門',
    goal: 'Aマイナーペンタトニックを使い、着地音と休符を選んで伴奏に合わせる。',
    days: [
      {
        title: '基準になるAを見つける', minutes: 5,
        task: '「Aマイナー 1（5〜8F）」を選び、盤面でルートのRを確認します。ギターの6弦5F、4弦7F、1弦5FのAを順に弾く練習を5回行います。',
        check: '3か所のAを見失わず、5回たどれる。', query: '?drill=pentatonic',
      },
      {
        title: '5つの音を順に弾く', minutes: 8,
        task: '「Aマイナー 1（5〜8F）」を選び、A、C、D、E、Gの順を盤面で確かめます。6弦5FのAから1オクターブ上のAまで上がって戻る練習を、ゆっくり5往復します。',
        check: '音を飛ばさず3往復できる。', query: '?drill=pentatonic',
      },
      {
        title: '形の中で度数を探す', minutes: 8,
        task: '「Aマイナー 1（5〜8F）」で「度数を探す」を10問行います。間違えた度数は答えの位置と音名を確認し、ギターでも3回弾きます。',
        check: '10問中8問以上正解し、間違えた音を言える。', query: '?drill=pentatonic',
      },
      {
        title: 'ピックを交互に動かす', minutes: 8,
        task: 'オルタネイトの課題を開き、下向きと上向きのピッキングを交互に行います。遅いテンポで表示の基礎練習を3回行い、弦を移るときも順番を保ちます。',
        check: '3回続けてピックの向きを交互に保てる。', query: '?drill=techniques&preset=alternate',
      },
      {
        title: 'Amの構成音を知る', minutes: 8,
        task: 'コードトーンでルートA、タイプmを選び、10問答えます。Amの構成音A、C、Eを声に出し、正解の位置をギターでも確かめます。',
        check: 'A、C、Eを言えて10問中8問以上正解する。', query: '?practice=chord-tone',
      },
      {
        title: 'コードの音への着地をまねる', minutes: 10,
        task: '「コードの音に着地」を選び、テンポを60にします。表示に合わせて4小節を3回弾き、各小節の4拍目に来るA、D、E、Aを確認します。',
        check: '4小節の着地音を3回とも合わせられる。', query: '?drill=phrases&preset=play-9-landing',
      },
      {
        title: '最初の1週間を確かめる', minutes: 10,
        task: '「Aマイナー 1（5〜8F）」の度数問題を10問解きます。その後はギターでAから上がって戻る練習を3往復し、最後のAを2拍伸ばします。',
        check: '10問中9問以上正解し、Aで終われる。', query: '?drill=pentatonic',
      },
      {
        title: '弾く時間と休む時間を分ける', minutes: 8,
        task: 'AmとAmの伴奏をテンポ60で繰り返します。1小節はAだけを4分音符で弾き、次の1小節は休む組み合わせを4回行います。',
        check: '休んだ後の1拍目に4回戻れる。', query: '?drill=backing&preset=play:am,am',
      },
      {
        title: '3つの音に絞って弾く', minutes: 8,
        task: 'AmとAmの伴奏をテンポ60で繰り返し、A、C、Eだけを使います。1小節に2音だけ弾く練習を8小節行い、各小節の最後の音をAにします。',
        check: '使う音を3種類に絞って8小節続けられる。', query: '?drill=backing&preset=play:am,am',
      },
      {
        title: '同じ音の間隔を変える', minutes: 10,
        task: 'AmとAmの伴奏をテンポ60で繰り返します。AとCの2音を、1小節目は1拍目と3拍目、2小節目は2拍目と4拍目に弾く練習を4回行います。',
        check: '同じ2音でも弾く拍を切り替えられる。', query: '?drill=backing&preset=play:am,am',
      },
      {
        title: 'ハンマリングで音をつなぐ', minutes: 8,
        task: 'ハンマリングの表示課題を遅いテンポで5回練習します。最初の音をピックで弾き、次の音は押弦する指で鳴らし、音量の差を聴きます。',
        check: '2音目が消えずに5回つながる。', query: '?drill=techniques&preset=hammer',
      },
      {
        title: 'プリングで戻る', minutes: 8,
        task: 'プリングの表示課題を5回行います。高い音を鳴らしてから指を外し、低い音が鳴るまでをひと続きに練習します。',
        check: '低い音が途切れず5回聞こえる。', query: '?drill=techniques&preset=pull',
      },
      {
        title: '長3度と短3度を聴き分ける', minutes: 8,
        task: '耳トレで「3度の明暗」を選んで10問答えます。間違えた問題はもう一度聴き、広い長3度と狭い短3度の響きを比べます。',
        check: '10問中8問以上、耳で選べる。', query: '?practice=ear',
      },
      {
        title: '伴奏だけで着地する', minutes: 12,
        task: '「コードの音に着地」をテンポ60で1回復習してから、伴奏だけの再生に切り替えます。4小節の流れを3回弾き、各小節の4拍目をA、D、E、Aに合わせます。',
        check: '手本の単音なしで3回着地を合わせられる。', query: '?drill=phrases&preset=play-9-landing',
      },
      {
        title: '隣の形を覚える', minutes: 10,
        task: '「Aマイナー 2（7〜10F）」を選び、Aの位置を確認してから度数問題を10問解きます。正解した音をギターで弾き、5〜8Fの形との共通音を2か所探します。',
        check: '10問中8問以上正解し、共通の位置を2か所示せる。', query: '?drill=pentatonic',
      },
      {
        title: '形をまたいで同じ音を探す', minutes: 10,
        task: '「Aマイナー 1（5〜8F）」を選び、「隣の形で同じ音を探す」を有効にして10問行います。移動先で同じ音名を答え、ギターでも移動を確かめます。',
        check: '移動先の形で10問中8問以上正解する。', query: '?drill=pentatonic',
      },
      {
        title: 'スライドで位置を変える', minutes: 8,
        task: 'スライドの表示課題を5回練習します。最初の音を弾いてから指を弦に触れたまま移動し、到着した音を1拍保ちます。',
        check: '途中で音が消えず、到着音を5回保てる。', query: '?drill=techniques&preset=slide',
      },
      {
        title: '隣のポジションへつなぐ', minutes: 12,
        task: 'フレーズの「隣のポジションへ」を選び、テンポ60で3回弾きます。3弦7Fから9Fへの移動と、2弦10FのAへの到着を先に単独で5回確かめます。',
        check: '位置を移しても4小節を止まらず1回弾ける。', query: '?drill=phrases&preset=play-9-adjacent',
      },
      {
        title: 'Dmの音を着地点に加える', minutes: 8,
        task: 'コードトーンでルートD、タイプmを選んで10問答えます。DmのD、F、Aのうち、AマイナーペンタトニックにもあるDとAをギターで各3回弾きます。',
        check: 'Dmの3音と、ペンタと共通する2音を言える。', query: '?practice=chord-tone',
      },
      {
        title: '2つのコードで終わり方を変える', minutes: 12,
        task: 'AmとDmの伴奏をテンポ60で繰り返します。Aマイナーペンタトニックから音を選び、Amの小節ではA、Dmの小節ではDで終える練習を4巡します。',
        check: '4巡のうち3巡、コードごとの終止音を合わせる。', query: '?drill=backing&preset=play:am,dm',
      },
      {
        title: '音数を減らして復習する', minutes: 10,
        task: 'AmとDmの伴奏をテンポ60で4巡します。各小節で2音だけ弾き、残りは休み、AmではA、DmではDを必ず1回使います。',
        check: '休符を保ちながら4巡できる。', query: '?drill=backing&preset=play:am,dm',
      },
      {
        title: 'チョーキングの到達音を聴く', minutes: 8,
        task: 'チョーキングの課題で、表示された到達音を先に聴いてから練習します。無理のない力で5回行い、上げた音が手本の高さに合うか確かめます。',
        check: '5回中3回、手本の到達音と高さが合う。', query: '?drill=techniques&preset=bend',
      },
      {
        title: '伸ばす音に揺れを加える', minutes: 8,
        task: 'ビブラートの表示課題を5回行います。まず音をまっすぐ1拍伸ばし、その後に小さく均等な揺れを加えます。',
        check: '最初の音程を保ち、急に大きく揺らさず5回伸ばせる。', query: '?drill=techniques&preset=vibrato',
      },
      {
        title: '通過する音と止まる音を分ける', minutes: 12,
        task: '「ブルーノートを通過」を選び、テンポ60で3回練習します。3弦8FのE♭は通り道として扱い、次のDまたはEへ進む箇所を盤面で確認します。',
        check: 'E♭の位置を示し、そこで止まらず次の音へ進める。', query: '?drill=phrases&preset=play-9-blue',
      },
      {
        title: '同じ形でも中心音を変える', minutes: 10,
        task: '「Cメジャー（5〜8F）」を選んで度数問題を10問解きます。Aマイナーと音は共通でもRがCになることを確認し、Cで始めてCで終わる上行と下行を3往復します。',
        check: 'CをR、AをM6として答えられる。', query: '?drill=pentatonic',
      },
      {
        title: 'Cの伴奏で中心音を保つ', minutes: 10,
        task: 'CとCの伴奏をテンポ60で8小節流します。CメジャーペンタトニックのC、D、E、G、Aだけを使い、2小節ごとにCで終わります。',
        check: '4回の区切りすべてでCに戻れる。', query: '?drill=backing&preset=play:c,c',
      },
      {
        title: '伴奏が変わる前に音を決める', minutes: 12,
        task: 'Am、Dm、Em、Amの伴奏をテンポ60で4巡します。次のコードを見て、各小節の1拍目にA、D、E、Aを弾き、残りの拍は休みます。',
        check: '次を先読みして4巡中3巡の1拍目を合わせる。', query: '?drill=backing&preset=play:am,dm,em,am',
      },
      {
        title: '短い問いかけに答える', minutes: 12,
        task: 'AmとAmの伴奏をテンポ60で8小節流します。奇数小節はA、Cの2音を弾き、偶数小節はC、Aの2音で応じ、それぞれ残りの拍は休みます。',
        check: '問いと答えの4組を拍から外れず弾ける。', query: '?drill=backing&preset=play:am,am',
      },
      {
        title: '苦手な移動だけを直す', minutes: 10,
        task: 'フレーズの「隣のポジションへ」をテンポ60で1回弾き、止まった移動を1か所選びます。その前後2音だけを5回練習してから、4小節をもう2回弾きます。',
        check: '選んだ移動を含む4小節を2回止まらず弾ける。', query: '?drill=phrases&preset=play-9-adjacent',
      },
      {
        title: '着地と休符を選んで仕上げる', minutes: 15,
        task: 'Am、Dm、Em、Amの伴奏をテンポ60で4巡します。Aマイナーペンタトニックを使い、各小節に1拍以上の休符を入れ、最後の小節はAで終えます。',
        check: '4巡を止めず、休符と最後のAを両方守れる。', query: '?drill=backing&preset=play:am,dm,em,am',
      },
    ],
  },
  {
    id: 'blues',
    title: 'ブルースギター入門',
    goal: 'Aの12小節ブルースを数え、シャッフルの伴奏と短い単音練習を合わせる。',
    days: [
      {
        title: 'A7の響きを確かめる', minutes: 8,
        task: 'A7の図を見て、鳴らす弦を1本ずつ弾く練習を5回行います。A、C♯、E、Gが構成音であることを確認してから、和音を4拍伸ばします。',
        check: '鳴らす各弦が聞こえ、A7を5回押さえ直せる。', query: '?chord=a7',
      },
      {
        title: 'D7へ移る', minutes: 8,
        task: 'D7の押さえ方と構成音D、F♯、A、Cを確認します。ギターでA7を4拍、D7を4拍弾く組み合わせを5回行います。',
        check: '5回の切り替えでD7の鳴らす弦が響く。', query: '?chord=d7',
      },
      {
        title: 'E7を加えて3和音をそろえる', minutes: 10,
        task: 'E7の図でE、G♯、B、Dを確かめます。A7、D7、E7、A7を各4拍で5巡し、コードを替える直前に次の形を思い出します。',
        check: '3種類のコードを5巡止まらず替えられる。', query: '?chord=e7',
      },
      {
        title: '12小節の場所を数える', minutes: 10,
        task: '12小節ブルースをテンポ60、シャッフルOFFで再生します。まず弾かずに小節番号を声に出して1巡し、次の2巡は各小節の1拍目だけコードを弾きます。',
        check: '5小節目のD7と9小節目のE7を見失わない。', query: '?drill=backing&preset=blues',
      },
      {
        title: 'シャッフルの長短を感じる', minutes: 10,
        task: '12小節ブルースをテンポ60、シャッフルONで聴き、1拍の長い音と短い音を手拍子で2巡まねます。次に弦を軽くミュートし、同じ長短で右手を2巡動かします。',
        check: '均等な2分割に戻らず12小節を1巡できる。', query: '?drill=backing&preset=blues',
      },
      {
        title: '単音に使う5音を覚える', minutes: 10,
        task: '「Aマイナー 1（5〜8F）」を選び、A、C、D、E、Gを確認します。ギターでAから1オクターブ上のAまで上がって戻る練習を3往復し、度数問題を10問解きます。',
        check: '3往復でき、10問中8問以上正解する。', query: '?drill=pentatonic',
      },
      {
        title: '伴奏で前半を復習する', minutes: 12,
        task: '12小節ブルースをテンポ60、シャッフルONで3巡弾きます。各小節の1拍目にコードを1回鳴らし、残りの拍は数えて、12小節目のE7からA7への戻りを確かめます。',
        check: '3巡続けて、最初のA7へ拍通りに戻れる。', query: '?drill=backing&preset=blues',
      },
      {
        title: 'AとEだけで単音を合わせる', minutes: 10,
        task: '12小節ブルースをテンポ60で流し、最初の4小節だけAとEを使って1小節に2音弾きます。5小節目からは休んで数え、次の巡回でも同じ練習を計3回行います。',
        check: '弾く4小節と休む8小節を3回区別できる。', query: '?drill=backing&preset=blues',
      },
      {
        title: 'ブルーノートの位置を知る', minutes: 10,
        task: 'フレーズの「ブルーノートを通過」をテンポ60で3回練習します。Aを基準にした♭5のE♭が3弦8Fであることを確認し、その前後の音をゆっくり弾きます。',
        check: '3弦8Fを示し、前後の音まで途切れず弾ける。', query: '?drill=phrases&preset=play-9-blue',
      },
      {
        title: 'チョーキングの音程を合わせる', minutes: 8,
        task: 'チョーキングの表示課題で、目標の高さを聴いてから5回練習します。上げる前と上げた後を比べ、音程が足りない場合は力任せにせず動きを小さく確かめます。',
        check: '5回中3回、目標の音程に合わせられる。', query: '?drill=techniques&preset=bend',
      },
      {
        title: 'コードが替わったらルートを弾く', minutes: 12,
        task: '12小節ブルースをテンポ60で3巡し、「狙う音」はルートにします。各小節の1拍目に表示の位置を参考にA7ではA、D7ではD、E7ではEを単音で弾きます。',
        check: 'コード変更のある5、7、9、10、11、12小節目を合わせる。', query: '?drill=backing&preset=blues',
      },
      {
        title: '同じ音を繰り返して応じる', minutes: 12,
        task: '12小節ブルースをテンポ60で2巡します。1〜2小節目はAとCの短い2音を繰り返し、3〜4小節目はEとAで応じ、残りはコードのルートを1拍目に弾きます。',
        check: '最初の4小節で繰り返しと応答を作り分けられる。', query: '?drill=backing&preset=blues',
      },
      {
        title: '7thコードの3度を狙う', minutes: 10,
        task: 'コードトーンでAの7を選び10問答え、3度のC♯を確認します。Dの7とEの7に切り替えて各3問行い、3度がそれぞれF♯とG♯になることをギターでも確かめます。',
        check: 'A7、D7、E7の3度を音名で言える。', query: '?practice=chord-tone',
      },
      {
        title: '12小節を自分で進める', minutes: 15,
        task: '12小節ブルースをテンポ60、シャッフルONで3巡します。1巡目はコード、2巡目は各小節のルート、3巡目はAマイナーペンタトニックの短い単音と休符で弾き、最後はAに戻ります。',
        check: '3巡の役割を替えても小節を見失わずAで終われる。', query: '?drill=backing&preset=blues',
      },
    ],
  },
  {
    id: 'jazz',
    title: 'ジャズギター入門',
    goal: '7thコードの構成音とガイド音を把握し、ii-V-Iの伴奏と単音練習につなげる。',
    days: [
      {
        title: 'Cmaj7を1音ずつ聴く', minutes: 8,
        task: 'Cmaj7の図を開き、鳴らす弦を低い方から1本ずつ5回弾きます。C、E、G、Bを構成音として確認し、最後に和音で鳴らします。',
        check: 'Cmaj7の4つの構成音を言える。', query: '?chord=cmaj7',
      },
      {
        title: 'Am7の響きに替える', minutes: 8,
        task: 'Am7の図を見てA、C、E、Gを確認します。Cmaj7とAm7を各4拍ずつ交互に5回弾き、共通するC、E、Gを意識します。',
        check: '共通する3音を言いながら5回切り替えられる。', query: '?chord=am7',
      },
      {
        title: 'G7とCmaj7の7度を比べる', minutes: 10,
        task: 'G7の図でG、B、D、Fを確認します。G7とCmaj7を各4拍で5回往復し、G7のFは短7度、Cmaj7のBは長7度と声に出します。',
        check: '2つの7度の違いを音名で説明できる。', query: '?chord=g7',
      },
      {
        title: 'Dm7の構成音を見つける', minutes: 8,
        task: 'コードトーンでルートD、タイプm7を選び、10問答えます。D、F、A、Cをギターでも探し、3度がF、7度がCと確認します。',
        check: 'Dm7の3度と7度を言えて、10問中8問以上正解する。', query: '?practice=chord-tone',
      },
      {
        title: 'Cのii-V-Iを知る', minutes: 8,
        task: '進行でキーC、ii-V-Iを選んで9問答えます。Dm7、G7、Cmaj7の順を読み、各コードのルートD、G、Cをギターで3巡弾きます。',
        check: '3つのコードとルートを順に言える。', query: '?practice=progression',
      },
      {
        title: 'キーの中で役割を答える', minutes: 8,
        task: 'キー機能でキーC、度数を答える設定にして10問行います。Dmはii、GはV、CはIであることを確認し、間違えたコードを3回声に出します。',
        check: 'C、Dm、Gの度数を迷わず答えられる。', query: '?practice=key-func',
      },
      {
        title: '7thコードの知識を復習する', minutes: 10,
        task: 'コードトーンでCのmaj7、Dのm7、Gの7を順に選び、各5問答えます。間違えた構成音は答えの位置をギターで3回弾いて確かめます。',
        check: '15問中12問以上正解する。', query: '?practice=chord-tone',
      },
      {
        title: '3度と7度だけを抜き出す', minutes: 10,
        task: 'ガイド音でキーC、ii-V-Iを選んで12問答えます。Dm7はFとC、G7はBとF、Cmaj7はEとBを狙うと確認します。',
        check: '各コードのガイド音2音を言えて12問中9問以上正解する。', query: '?practice=guide',
      },
      {
        title: 'CからBへの半音をつなぐ', minutes: 10,
        task: 'ガイド音でキーC、ii-V-Iを選び、Dm7の7度CとG7の3度Bを指板で確認します。ギターの2弦1FのCから開放のBへ1音ずつ移る練習を10回行い、クイズを6問解きます。',
        check: 'CからBが半音下行とわかり、10回滑らかに移れる。', query: '?practice=guide',
      },
      {
        title: 'FからEへの解決を聴く', minutes: 10,
        task: 'ガイド音でキーC、ii-V-IのG7とCmaj7を確認します。ギターの1弦1FのFから開放のEへ10回移り、G7の7度がCmaj7の3度へ半音下がる響きを聴きます。',
        check: 'FとEを弾き分け、それぞれのコードでの役割を言える。', query: '?practice=guide',
      },
      {
        title: 'G7からCmaj7へ伴奏を付ける', minutes: 12,
        task: 'G7とCmaj7の伴奏をテンポ60で4巡します。ギターは各小節の1拍目にコードを鳴らし、残りの3拍を伸ばして次の形を準備します。',
        check: '4巡のコード変更を1拍目に合わせられる。', query: '?drill=backing&preset=play:g7,cmaj7',
      },
      {
        title: '3度を伴奏に合わせる', minutes: 10,
        task: 'G7とCmaj7の伴奏で「狙う音」を3度、テンポを60にして4巡します。G7ではB、Cmaj7ではEを各小節の1拍目に単音で弾きます。',
        check: 'コードを見てBとEを4巡切り替えられる。', query: '?drill=backing&preset=play:g7,cmaj7',
      },
      {
        title: 'ガイド音を時間内に探す', minutes: 10,
        task: 'ガイド音でキーC、ii-V-Iを選んで12問答えます。各問は先に音名を声に出してから位置を選び、同じ音の別の位置も1か所探します。',
        check: '12問中10問以上正解し、別位置を1つ示せる。', query: '?practice=guide',
      },
      {
        title: '2週間の流れをまとめる', minutes: 12,
        task: '進行でキーC、ii-V-Iを選び12問答えます。Dm7、G7、Cmaj7の各構成音とガイド音を紙に書き、回答後の表示と照らし合わせます。',
        check: '3コードの構成音とガイド音を取り違えずに書ける。', query: '?practice=progression',
      },
      {
        title: 'コードを分けて弾く', minutes: 10,
        task: 'Am7の図を見てA、C、E、Gの位置を確認します。ギターで4音を1拍ずつ上行し、逆順に下行する練習を5往復します。',
        check: '和音を一度に鳴らさず、4音を5往復弾ける。', query: '?chord=am7',
      },
      {
        title: '同じコードで弾く拍を変える', minutes: 10,
        task: 'Am7とAm7の伴奏をテンポ60で8小節流します。前半4小節は1拍目と3拍目、後半4小節は2拍目と4拍目にコードを弾きます。',
        check: '拍の位置を替えても8小節数え続けられる。', query: '?drill=backing&preset=play:am7,am7',
      },
      {
        title: 'Gのii-V-Iへ移す', minutes: 10,
        task: '進行でキーG、ii-V-Iを選び9問答えます。Am7、D7、Gmaj7の順を確認し、ルートA、D、Gをギターで3巡弾きます。',
        check: 'Cのキーとの違いを区別して3コードを言える。', query: '?practice=progression',
      },
      {
        title: 'Gのガイド音を覚える', minutes: 12,
        task: 'ガイド音でキーG、ii-V-Iを選び12問答えます。Am7はCとG、D7はF♯とC、Gmaj7はBとF♯と確認し、CからBの移動をギターで5回弾きます。',
        check: '12問中9問以上正解し、D7からGmaj7の半音下行を示せる。', query: '?practice=guide',
      },
      {
        title: 'D7の押さえ方を使う', minutes: 8,
        task: 'D7の図を開き、D、F♯、A、Cを1本ずつ確かめます。Am7からD7へ各4拍で5回移り、ミュートする弦と鳴らす弦を区別します。',
        check: '5回の切り替えでD7の構成音が濁らず聞こえる。', query: '?chord=d7',
      },
      {
        title: 'Am7からD7へ3度をつなぐ', minutes: 12,
        task: 'Am7とD7の伴奏をテンポ60、「狙う音」を3度にして4巡します。Am7のC、D7のF♯を単音で弾き、2巡できたら同じ音の別位置でも2巡します。',
        check: '2種類の位置でCとF♯を切り替えられる。', query: '?drill=backing&preset=play:am7,d7',
      },
      {
        title: '2つのキーを復習する', minutes: 12,
        task: 'ガイド音でキーCのii-V-Iを6問、キーGのii-V-Iを6問解きます。共通する音があってもコードで役割が変わることを、CとF♯を例に確認します。',
        check: '合計12問中10問以上正解し、Gの進行にあるF♯を説明できる。', query: '?practice=guide',
      },
      {
        title: '3音のコードを土台にする', minutes: 10,
        task: 'トライアドでCメジャー、Dマイナー、Gメジャーを各2回組み立てます。CはC、E、G、DmはD、F、A、GはG、B、Dと声に出します。',
        check: '3つのトライアドを構成音を見ずに各1回作れる。', query: '?practice=triad',
      },
      {
        title: '構成音の間を半音でつなぐ', minutes: 10,
        task: 'クロマチックの表示課題を遅いテンポで5回行い、隣のフレットが半音と確認します。その後ギターの2弦1FのCから開放のB、1弦1FのFから開放のEを各5回弾きます。',
        check: 'CからBとFからEの半音下行を音を切らずに弾ける。', query: '?drill=techniques&preset=chromatic',
      },
      {
        title: '共通音を残して和音を替える', minutes: 10,
        task: 'Cmaj7とAm7の伴奏をテンポ60で4巡します。共通音C、E、Gのうちギターで鳴らせる1音を選び、コードが替わってもその単音を各小節1拍目に弾きます。',
        check: '選んだ音を言えて、4巡同じ音を保てる。', query: '?drill=backing&preset=play:cmaj7,am7',
      },
      {
        title: '4コードを伴奏する', minutes: 12,
        task: 'Cmaj7、Am7、D7、G7の伴奏をテンポ60で3巡します。各コードを1小節に1回弾き、D7はCのキーの外にあるF♯を含み、次のG7へ進むことを確認します。',
        check: '4コードを3巡弾き、D7のF♯を言える。', query: '?drill=backing&preset=play:cmaj7,am7,d7,g7',
      },
      {
        title: '3度の列で進行をたどる', minutes: 12,
        task: 'Cmaj7、Am7、D7、G7の伴奏をテンポ60、「狙う音」を3度にして3巡します。各小節でE、C、F♯、Bを1音ずつ弾き、次の音を先に声に出します。',
        check: '4つの3度を順番通りに3巡弾ける。', query: '?drill=backing&preset=play:cmaj7,am7,d7,g7',
      },
      {
        title: 'コードと単音を交互に弾く', minutes: 12,
        task: 'G7とCmaj7の伴奏をテンポ60で4巡します。1巡目はコード、2巡目は3度のBとEだけの単音に替え、同じ組み合わせをもう1回行います。',
        check: '和音と単音を切り替えても小節を見失わない。', query: '?drill=backing&preset=play:g7,cmaj7',
      },
      {
        title: 'ガイド音の弱点を直す', minutes: 10,
        task: 'ガイド音でキーC、ii-V-Iを12問解き、間違えたコードの3度と7度を紙に書きます。その2音をギターで各5回弾いてから、同じ設定で6問答えます。',
        check: '復習後の6問中5問以上正解する。', query: '?practice=guide',
      },
      {
        title: 'ii-V-Iを音名から組み立て直す', minutes: 12,
        task: '進行でキーG、ii-V-Iを選び12問答えます。開始前にAm7、D7、Gmaj7の構成音を紙に書き、答え合わせ後は各コードの3度だけをギターで3巡弾きます。',
        check: '3コードの構成音を書けて、C、F♯、Bを順に弾ける。', query: '?practice=progression',
      },
      {
        title: '伴奏と解決音で仕上げる', minutes: 15,
        task: 'G7とCmaj7の伴奏をテンポ60で4巡します。前半2巡はコードを弾き、後半2巡はG7のFからCmaj7のEへ単音で解決し、最後のEを4拍伸ばします。',
        check: 'コード伴奏から単音へ替え、FからEの解決で終われる。', query: '?drill=backing&preset=play:g7,cmaj7',
      },
    ],
  },
];
