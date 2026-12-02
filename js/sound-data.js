(function (root) {
  "use strict";

  // 声・BGM・ジングルの 一覧（設計書_女の子のなかま・声・BGM 5.1）。
  // tools/make_sound.py data で 作りなおす（手で 直さない）。text は 画面に出す かな、声も 同じ 内容。
  // hero の greet には 時間帯べつの greet-morning / greet-day / greet-night も ある（なければ greet を使う）。
  // bgm.seconds＝ループの 本当の 長さ（mp3 の 前後の すきまを 除く）。すきまが 残る ブラウザでは loopEnd に 使う。
  // 声と曲は Gemini（Google）の AI で 作ったもの（SynthID 入り）。ジングルは make_sound.py の 中で 合成。
  root.StampSoundData = {
    "version": 1,
    "bgm": {
      "today": {
        "file": "audio/bgm/today.mp3",
        "gain": 0.8,
        "loop": true,
        "seconds": 70.935
      },
      "nakama": {
        "file": "audio/bgm/nakama.mp3",
        "gain": 0.8,
        "loop": true,
        "seconds": 65.459
      },
      "book": {
        "file": "audio/bgm/book.mp3",
        "gain": 0.8,
        "loop": true,
        "seconds": 68.597
      },
      "kuku": {
        "file": "audio/bgm/kuku.mp3",
        "gain": 0.7,
        "loop": true,
        "seconds": 72.43
      },
      "game-hide": {
        "file": "audio/bgm/game-hide.mp3",
        "gain": 0.8,
        "loop": true,
        "seconds": 67.194
      },
      "game-cards": {
        "file": "audio/bgm/game-cards.mp3",
        "gain": 0.8,
        "loop": true,
        "seconds": 62.603
      },
      "game-catch": {
        "file": "audio/bgm/game-catch.mp3",
        "gain": 0.8,
        "loop": true,
        "seconds": 65.768
      },
      "game-wand": {
        "file": "audio/bgm/game-wand.mp3",
        "gain": 0.8,
        "loop": true,
        "seconds": 73.317
      }
    },
    "jingles": {
      "sticker": {
        "file": "audio/sfx/sticker.mp3"
      },
      "present": {
        "file": "audio/sfx/present.mp3"
      },
      "friend": {
        "file": "audio/sfx/friend.mp3"
      },
      "clear": {
        "file": "audio/sfx/clear.mp3"
      },
      "allDone": {
        "file": "audio/sfx/allDone.mp3"
      }
    },
    "voices": {
      "hero": {
        "events": {
          "greet": [
            {
              "text": "やっほー！ きょうも いっしょに いこうね",
              "file": "audio/voice/hero/greet-1.mp3"
            },
            {
              "text": "あえて うれしいな！ じゅんび ばっちりだよ",
              "file": "audio/voice/hero/greet-2.mp3"
            },
            {
              "text": "きょうは どんな ぼうけんに なるかな",
              "file": "audio/voice/hero/greet-3.mp3"
            },
            {
              "text": "まほうの ちず、 ひらいて みよう！",
              "file": "audio/voice/hero/greet-4.mp3"
            }
          ],
          "greet-morning": [
            {
              "text": "おはよう！ きょうも いっしょだね",
              "file": "audio/voice/hero/greet-morning-1.mp3"
            },
            {
              "text": "おはよう！ あさの ひかり、 きらきらだね",
              "file": "audio/voice/hero/greet-morning-2.mp3"
            },
            {
              "text": "おはよう！ ねぐせ、 まほうで なおしちゃおう",
              "file": "audio/voice/hero/greet-morning-3.mp3"
            }
          ],
          "greet-day": [
            {
              "text": "こんにちは！ あいに きたよ",
              "file": "audio/voice/hero/greet-day-1.mp3"
            },
            {
              "text": "やっほー！ おひるの ぼうけんだね",
              "file": "audio/voice/hero/greet-day-2.mp3"
            },
            {
              "text": "こんにちは！ きょうの ちず、 みてみよう",
              "file": "audio/voice/hero/greet-day-3.mp3"
            }
          ],
          "greet-night": [
            {
              "text": "こんばんは！ ほしが きれいだね",
              "file": "audio/voice/hero/greet-night-1.mp3"
            },
            {
              "text": "こんばんは！ よるの まほうも すてきだよ",
              "file": "audio/voice/hero/greet-night-2.mp3"
            },
            {
              "text": "こんばんは！ きょうは どんな いちにち だった？",
              "file": "audio/voice/hero/greet-night-3.mp3"
            }
          ],
          "sticker": [
            {
              "text": "できたね！ シール ぴかぴか！",
              "file": "audio/voice/hero/sticker-1.mp3"
            },
            {
              "text": "やったあ！ また ひとつ ふえたね",
              "file": "audio/voice/hero/sticker-2.mp3"
            },
            {
              "text": "わあ、 すてきな シール！",
              "file": "audio/voice/hero/sticker-3.mp3"
            },
            {
              "text": "ぺたっ！ いい かんじに はれたね",
              "file": "audio/voice/hero/sticker-4.mp3"
            }
          ],
          "todoStart": [
            {
              "text": "おかえり！ さきに やること、 いっしょに やろう",
              "file": "audio/voice/hero/todoStart-1.mp3"
            },
            {
              "text": "やることが おわったら、 ぼうけんに しゅっぱつ！",
              "file": "audio/voice/hero/todoStart-2.mp3"
            },
            {
              "text": "ひとつずつ、 ゆっくりで いいよ",
              "file": "audio/voice/hero/todoStart-3.mp3"
            }
          ],
          "todoDone": [
            {
              "text": "やること ぜんぶ できたね！ さあ、 シールを あつめよう",
              "file": "audio/voice/hero/todoDone-1.mp3"
            },
            {
              "text": "ばっちり！ ぼうけんの じゅんび できたよ",
              "file": "audio/voice/hero/todoDone-2.mp3"
            },
            {
              "text": "やったあ！ まほうの ちず、 ひらこう",
              "file": "audio/voice/hero/todoDone-3.mp3"
            }
          ],
          "allDone": [
            {
              "text": "ぜんぶ できたね！ きょうは おいわいだ！",
              "file": "audio/voice/hero/allDone-1.mp3"
            },
            {
              "text": "やったあ！ ぜんぶ ぴかぴかに なったよ",
              "file": "audio/voice/hero/allDone-2.mp3"
            },
            {
              "text": "きょうの ぼうけん、 だいせいこう！",
              "file": "audio/voice/hero/allDone-3.mp3"
            },
            {
              "text": "ぜんぶ できたね。 ゆっくり やすもうね",
              "file": "audio/voice/hero/allDone-4.mp3"
            }
          ],
          "present": [
            {
              "text": "わあ！ なにが はいってた？",
              "file": "audio/voice/hero/present-1.mp3"
            },
            {
              "text": "たからばこ、 ひらいたね！ きらきら！",
              "file": "audio/voice/hero/present-2.mp3"
            },
            {
              "text": "すてきな おとどけもの！ にあいそう",
              "file": "audio/voice/hero/present-3.mp3"
            },
            {
              "text": "あけて みたら…… わあ、 かわいい！",
              "file": "audio/voice/hero/present-4.mp3"
            }
          ],
          "friend": [
            {
              "text": "あたらしい ともだちが きたよ！",
              "file": "audio/voice/hero/friend-1.mp3"
            },
            {
              "text": "わあ、 ともだちが ふえたね！ ごあいさつ しよう",
              "file": "audio/voice/hero/friend-2.mp3"
            },
            {
              "text": "だれか きたみたい！ どきどき するね",
              "file": "audio/voice/hero/friend-3.mp3"
            }
          ],
          "outfit": [
            {
              "text": "あたらしい ふく！ きてみても いい？",
              "file": "audio/voice/hero/outfit-1.mp3"
            },
            {
              "text": "わあ、 かわいい ドレス！ くるっと まわっちゃう",
              "file": "audio/voice/hero/outfit-2.mp3"
            },
            {
              "text": "にあうかな？ どきどき！",
              "file": "audio/voice/hero/outfit-3.mp3"
            },
            {
              "text": "おきがえの まほう、 じゅんび オッケー！",
              "file": "audio/voice/hero/outfit-4.mp3"
            }
          ],
          "gameStart": [
            {
              "text": "いくよー！ よーい、 スタート！",
              "file": "audio/voice/hero/gameStart-1.mp3"
            },
            {
              "text": "あそぼう！ じゅんびは いい？",
              "file": "audio/voice/hero/gameStart-2.mp3"
            },
            {
              "text": "わくわく するね！ はじめよう",
              "file": "audio/voice/hero/gameStart-3.mp3"
            }
          ],
          "gameClear": [
            {
              "text": "クリア！ たのしかったね！",
              "file": "audio/voice/hero/gameClear-1.mp3"
            },
            {
              "text": "やったね！ さいごまで できたね",
              "file": "audio/voice/hero/gameClear-2.mp3"
            },
            {
              "text": "クリア おめでとう！ ハイタッチ！",
              "file": "audio/voice/hero/gameClear-3.mp3"
            }
          ],
          "gameTry": [
            {
              "text": "おしい！ もういっかい やってみる？",
              "file": "audio/voice/hero/gameTry-1.mp3"
            },
            {
              "text": "だいじょうぶ！ つぎは きっと いけるよ",
              "file": "audio/voice/hero/gameTry-2.mp3"
            },
            {
              "text": "あと ちょっと だったね！ もういちど あそぼう",
              "file": "audio/voice/hero/gameTry-3.mp3"
            }
          ],
          "kukuStart": [
            {
              "text": "ククで あそぼう！ じゅんび いい？",
              "file": "audio/voice/hero/kukuStart-1.mp3"
            },
            {
              "text": "まほうの ククだよ！ いくよー",
              "file": "audio/voice/hero/kukuStart-2.mp3"
            },
            {
              "text": "ゆっくりで いいよ。 はじめよう",
              "file": "audio/voice/hero/kukuStart-3.mp3"
            }
          ],
          "kukuClear": [
            {
              "text": "ぜんぶ こたえられたね！ やったあ",
              "file": "audio/voice/hero/kukuClear-1.mp3"
            },
            {
              "text": "ククの まほう、 せいこう！",
              "file": "audio/voice/hero/kukuClear-2.mp3"
            },
            {
              "text": "クリア！ じぶんで かんがえたね",
              "file": "audio/voice/hero/kukuClear-3.mp3"
            }
          ],
          "kukuMiss": [
            {
              "text": "おしい！ もういっかい みてみよう",
              "file": "audio/voice/hero/kukuMiss-1.mp3"
            },
            {
              "text": "だいじょうぶ、 ゆっくり かんがえよう",
              "file": "audio/voice/hero/kukuMiss-2.mp3"
            },
            {
              "text": "あれれ？ もう いちど かぞえて みよう",
              "file": "audio/voice/hero/kukuMiss-3.mp3"
            }
          ],
          "photo": [
            {
              "text": "ひゃくてん おめでとう！ しゃしん、 とどけたよ",
              "file": "audio/voice/hero/photo-1.mp3"
            },
            {
              "text": "わあ、 ひゃくてん！ ていねいに やったんだね",
              "file": "audio/voice/hero/photo-2.mp3"
            },
            {
              "text": "ひゃくてんの しゃしん、 たからものだね",
              "file": "audio/voice/hero/photo-3.mp3"
            }
          ],
          "mapNext": [
            {
              "text": "つぎの ちずだ！ どんな ところかな",
              "file": "audio/voice/hero/mapNext-1.mp3"
            },
            {
              "text": "あたらしい ばしょに ついたよ！",
              "file": "audio/voice/hero/mapNext-2.mp3"
            },
            {
              "text": "わあ、 けしきが かわったね！ いこう",
              "file": "audio/voice/hero/mapNext-3.mp3"
            }
          ]
        }
      },
      "girl-luna": {
        "events": {
          "hello": [
            {
              "text": "はじめまして。 わたしは たんてい。 なぞは まかせて",
              "file": "audio/voice/girl-luna/hello-1.mp3"
            },
            {
              "text": "きつねと いっしょに なぞを おってるの",
              "file": "audio/voice/girl-luna/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "なるほどね。 きょうの なぞも とけそう",
              "file": "audio/voice/girl-luna/tap-1.mp3"
            },
            {
              "text": "むしめがねで みると…… ふふ、 みつけた",
              "file": "audio/voice/girl-luna/tap-2.mp3"
            },
            {
              "text": "ちいさな ヒントほど だいじなのよ",
              "file": "audio/voice/girl-luna/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "さあ、 いこう。 あしあとを たどるわよ",
              "file": "audio/voice/girl-luna/walk-1.mp3"
            },
            {
              "text": "さんぽも ちょうさの うちよ",
              "file": "audio/voice/girl-luna/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "なるほどね。 この かっこう、 わるくないわ",
              "file": "audio/voice/girl-luna/wear-1.mp3"
            },
            {
              "text": "へんそう かんりょう。 ふふっ",
              "file": "audio/voice/girl-luna/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "なるほどね。 また ひとつ できたのね",
              "file": "audio/voice/girl-luna/cheer-1.mp3"
            },
            {
              "text": "おみごと。 シールの なぞも かいけつね",
              "file": "audio/voice/girl-luna/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-kurumi": {
        "events": {
          "hello": [
            {
              "text": "やっほー！ もりから きたよ！ どんぐり あげる！",
              "file": "audio/voice/girl-kurumi/hello-1.mp3"
            },
            {
              "text": "こんにちは！ りすと どんぐり さがし ちゅう！",
              "file": "audio/voice/girl-kurumi/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "あれ？ どんぐり、 どこに しまったっけ",
              "file": "audio/voice/girl-kurumi/tap-1.mp3"
            },
            {
              "text": "もりの においって いいよね！",
              "file": "audio/voice/girl-kurumi/tap-2.mp3"
            },
            {
              "text": "わわっ、 ころびそう！ えへへ",
              "file": "audio/voice/girl-kurumi/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "いこいこ！ はっぱの みち、 ふかふかだよ",
              "file": "audio/voice/girl-kurumi/walk-1.mp3"
            },
            {
              "text": "いっしょに たんけん！ わくわく！",
              "file": "audio/voice/girl-kurumi/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "わあい！ にあう？ にあう？",
              "file": "audio/voice/girl-kurumi/wear-1.mp3"
            },
            {
              "text": "おしゃれ しちゃった！ えへへ",
              "file": "audio/voice/girl-kurumi/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "やったー！ いっしょに ばんざい！",
              "file": "audio/voice/girl-kurumi/cheer-1.mp3"
            },
            {
              "text": "わあ、 シール ふえたね！ ぴょんぴょん！",
              "file": "audio/voice/girl-kurumi/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-stella": {
        "events": {
          "hello": [
            {
              "text": "はじめまして。 よぞらを よむのが すきなの",
              "file": "audio/voice/girl-stella/hello-1.mp3"
            },
            {
              "text": "ほしの おはなし、 いっしょに しましょう",
              "file": "audio/voice/girl-stella/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "ほしは ね、 ひるも そらに いるのよ",
              "file": "audio/voice/girl-stella/tap-1.mp3"
            },
            {
              "text": "ふくろうは よるが とくい なの",
              "file": "audio/voice/girl-stella/tap-2.mp3"
            },
            {
              "text": "きょうの よぞら、 どんな ほしが みえるかな",
              "file": "audio/voice/girl-stella/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "ゆっくり いきましょう。 ほしが みちを てらすわ",
              "file": "audio/voice/girl-stella/walk-1.mp3"
            },
            {
              "text": "いっしょに あるくと、 そらが ちかく なるみたい",
              "file": "audio/voice/girl-stella/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "まあ…… ほしみたいに きらきら",
              "file": "audio/voice/girl-stella/wear-1.mp3"
            },
            {
              "text": "すてきね。 よぞらに にあいそう",
              "file": "audio/voice/girl-stella/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "まあ、 あたらしい ほしが ひかったみたい",
              "file": "audio/voice/girl-stella/cheer-1.mp3"
            },
            {
              "text": "シール、 ながれぼしみたいに きれい",
              "file": "audio/voice/girl-stella/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-iroha": {
        "events": {
          "hello": [
            {
              "text": "やっほー！ えを かくのが だいすき！",
              "file": "audio/voice/girl-iroha/hello-1.mp3"
            },
            {
              "text": "はじめまして！ この こ、 いろが かわるんだよ！",
              "file": "audio/voice/girl-iroha/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "ひらめいた！ そらを ピンクに ぬっちゃおう！",
              "file": "audio/voice/girl-iroha/tap-1.mp3"
            },
            {
              "text": "あはは！ ほっぺに えのぐ ついてた？",
              "file": "audio/voice/girl-iroha/tap-2.mp3"
            },
            {
              "text": "いろって まほう みたいだよね！",
              "file": "audio/voice/girl-iroha/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "いこう！ みちを にじいろに しちゃおう",
              "file": "audio/voice/girl-iroha/walk-1.mp3"
            },
            {
              "text": "いっしょに いく！ なに かこうかな～",
              "file": "audio/voice/girl-iroha/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "いいね いいね！ いろの くみあわせ、 さいこう！",
              "file": "audio/voice/girl-iroha/wear-1.mp3"
            },
            {
              "text": "あはは、 かわいい！ えに かきたく なっちゃう",
              "file": "audio/voice/girl-iroha/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "やったー！ いろが ひとつ ふえた かんじ！",
              "file": "audio/voice/girl-iroha/cheer-1.mp3"
            },
            {
              "text": "あはは！ シール、 ぱあっと ひかったね！",
              "file": "audio/voice/girl-iroha/cheer-2.mp3"
            }
          ]
        }
      },
      "kitten": {
        "events": {
          "hello": [
            {
              "text": "きょうも いっしょだみゃ！",
              "file": "audio/voice/kitten/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "ひなたぼっこ、 ぽかぽか だみゃ～",
              "file": "audio/voice/kitten/tap-1.mp3"
            },
            {
              "text": "ちょっと こわがり…… でも いっしょなら へいきだみゃ",
              "file": "audio/voice/kitten/tap-2.mp3"
            }
          ]
        }
      },
      "rabbit": {
        "events": {
          "hello": [
            {
              "text": "にんじん、 はんぶんこ しよう！ ぴょこ",
              "file": "audio/voice/rabbit/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "みみ ぴーん！ なんでも きこえる ぴょこ",
              "file": "audio/voice/rabbit/tap-1.mp3"
            },
            {
              "text": "おひるね だいすき。 ふわあ…… ぴょこ",
              "file": "audio/voice/rabbit/tap-2.mp3"
            }
          ]
        }
      },
      "puppy": {
        "events": {
          "hello": [
            {
              "text": "おさんぽ いこう！ わふっ！",
              "file": "audio/voice/puppy/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "ボール なげて！ わふわふ！",
              "file": "audio/voice/puppy/tap-1.mp3"
            },
            {
              "text": "しっぽが かってに ふれちゃう わふ",
              "file": "audio/voice/puppy/tap-2.mp3"
            }
          ]
        }
      },
      "unicorn": {
        "events": {
          "hello": [
            {
              "text": "にじを さがしに いこう！ きらりん",
              "file": "audio/voice/unicorn/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "あめあがりの そらって、 すてき きらりん",
              "file": "audio/voice/unicorn/tap-1.mp3"
            },
            {
              "text": "つのが ひかるのは、 うれしい しるし きらりん",
              "file": "audio/voice/unicorn/tap-2.mp3"
            }
          ]
        }
      },
      "fox": {
        "events": {
          "hello": [
            {
              "text": "なぞは ぜんぶ おみとおし！ くんくん",
              "file": "audio/voice/fox/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "この におい…… なにか あるぞ くんくん",
              "file": "audio/voice/fox/tap-1.mp3"
            },
            {
              "text": "しっぽ さわると くすぐったいよ くんくん",
              "file": "audio/voice/fox/tap-2.mp3"
            }
          ]
        }
      },
      "squirrel": {
        "events": {
          "hello": [
            {
              "text": "みつけた！ どんぐり ころりん！",
              "file": "audio/voice/squirrel/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "たからの ばしょは ちずに かいたよ ころりん",
              "file": "audio/voice/squirrel/tap-1.mp3"
            },
            {
              "text": "あれ？ どこに うめたっけ？ ころりん",
              "file": "audio/voice/squirrel/tap-2.mp3"
            }
          ]
        }
      },
      "owl": {
        "events": {
          "hello": [
            {
              "text": "ほう ほう。 それは いい しつもんだね",
              "file": "audio/voice/owl/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "ほしを かぞえて いたんだ ほう",
              "file": "audio/voice/owl/tap-1.mp3"
            },
            {
              "text": "ねむい ときは、 かためだけ とじるの ほう",
              "file": "audio/voice/owl/tap-2.mp3"
            }
          ]
        }
      },
      "chameleon": {
        "events": {
          "hello": [
            {
              "text": "へんそうなら まかせて！ ぺろりん",
              "file": "audio/voice/chameleon/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "びっくり すると ピンクに なっちゃう ぺろりん",
              "file": "audio/voice/chameleon/tap-1.mp3"
            },
            {
              "text": "きせかえ だいすき！ ぺろりん",
              "file": "audio/voice/chameleon/tap-2.mp3"
            }
          ]
        }
      },
      "girl-kanade": {
        "events": {
          "hello": [
            {
              "text": "あ、 あの…… はじめまして。 ピアノが すきなの",
              "file": "audio/voice/girl-kanade/hello-1.mp3"
            },
            {
              "text": "こねずみと いっしょに うたって いるの",
              "file": "audio/voice/girl-kanade/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "ふんふん…… あっ、 きこえちゃった？",
              "file": "audio/voice/girl-kanade/tap-1.mp3"
            },
            {
              "text": "ドレミの うた、 いっしょに うたう？",
              "file": "audio/voice/girl-kanade/tap-2.mp3"
            },
            {
              "text": "ピアノの おと、 やさしくて すき",
              "file": "audio/voice/girl-kanade/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "いっしょに いって いいの？ うれしい",
              "file": "audio/voice/girl-kanade/walk-1.mp3"
            },
            {
              "text": "あるく リズム、 たん たん たん",
              "file": "audio/voice/girl-kanade/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "に、 にあうかな…… ありがとう",
              "file": "audio/voice/girl-kanade/wear-1.mp3"
            },
            {
              "text": "ちょっと はずかしい けど、 うれしいな",
              "file": "audio/voice/girl-kanade/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "わあ…… おめでとうの うた、 うたいたい",
              "file": "audio/voice/girl-kanade/cheer-1.mp3"
            },
            {
              "text": "できたね。 こころが ぽろろんって なったよ",
              "file": "audio/voice/girl-kanade/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-maika": {
        "events": {
          "hello": [
            {
              "text": "はじめまして！ おどるの だいすき！ くるくる～！",
              "file": "audio/voice/girl-maika/hello-1.mp3"
            },
            {
              "text": "こんにちは！ フラミンゴと ダンスしに きたよ！",
              "file": "audio/voice/girl-maika/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "ワン、 ツー、 くるりん！",
              "file": "audio/voice/girl-maika/tap-1.mp3"
            },
            {
              "text": "かたあしで たてるかな？ フラミンゴみたいに！",
              "file": "audio/voice/girl-maika/tap-2.mp3"
            },
            {
              "text": "おどると こころが ぽかぽか するよ！",
              "file": "audio/voice/girl-maika/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "ステップ ふんで いこう！ るんるん！",
              "file": "audio/voice/girl-maika/walk-1.mp3"
            },
            {
              "text": "いっしょに いく！ スキップ しちゃう！",
              "file": "audio/voice/girl-maika/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "わあ、 くるっと まわると ひらひら！",
              "file": "audio/voice/girl-maika/wear-1.mp3"
            },
            {
              "text": "ステージに たてそう！ ありがとう！",
              "file": "audio/voice/girl-maika/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "やったあ！ おいわいの ダンス！ くるくる～！",
              "file": "audio/voice/girl-maika/cheer-1.mp3"
            },
            {
              "text": "シール ぺたっ！ ターン、 きめっ！",
              "file": "audio/voice/girl-maika/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-kokono": {
        "events": {
          "hello": [
            {
              "text": "はじめまして！ かずの なぞが だいすきです！",
              "file": "audio/voice/girl-kokono/hello-1.mp3"
            },
            {
              "text": "ハムスターと かずを かぞえて いました！",
              "file": "audio/voice/girl-kokono/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "かんがえるって、 たのしいですよね！",
              "file": "audio/voice/girl-kokono/tap-1.mp3"
            },
            {
              "text": "ほっぺの たね、 なんこ かな？ ひみつです！",
              "file": "audio/voice/girl-kokono/tap-2.mp3"
            },
            {
              "text": "めがね くいっ。 じゅんび オッケーです！",
              "file": "audio/voice/girl-kokono/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "いきましょう！ あるいた かず、 かぞえますね",
              "file": "audio/voice/girl-kokono/walk-1.mp3"
            },
            {
              "text": "いち、 に、 さん…… さんぽ スタート！",
              "file": "audio/voice/girl-kokono/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "おお！ これは ぴったりの こたえです！",
              "file": "audio/voice/girl-kokono/wear-1.mp3"
            },
            {
              "text": "にあいますか？ ちょっと てれますね",
              "file": "audio/voice/girl-kokono/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "シール いちまい ふえました！ きろく します！",
              "file": "audio/voice/girl-kokono/cheer-1.mp3"
            },
            {
              "text": "やりましたね！ ハイタッチです！",
              "file": "audio/voice/girl-kokono/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-minamo": {
        "events": {
          "hello": [
            {
              "text": "こんにちは～。 うみから きたよ～",
              "file": "audio/voice/girl-minamo/hello-1.mp3"
            },
            {
              "text": "あざらしと およぐのが すきなの～",
              "file": "audio/voice/girl-minamo/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "なみの おと、 きこえる～？ ざざーん",
              "file": "audio/voice/girl-minamo/tap-1.mp3"
            },
            {
              "text": "ぷかぷか うかぶの、 きもちいいよ～",
              "file": "audio/voice/girl-minamo/tap-2.mp3"
            },
            {
              "text": "かいがら ひろったの。 みる～？",
              "file": "audio/voice/girl-minamo/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "いっしょに いこ～。 ゆっくりで いいよ～",
              "file": "audio/voice/girl-minamo/walk-1.mp3"
            },
            {
              "text": "おさんぽ、 なみうちぎわ みたい～",
              "file": "audio/voice/girl-minamo/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "わあ～、 うみみたいに きれい～",
              "file": "audio/voice/girl-minamo/wear-1.mp3"
            },
            {
              "text": "にあう～？ うれしいなあ～",
              "file": "audio/voice/girl-minamo/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "やったね～。 なみも よろこんでるよ～",
              "file": "audio/voice/girl-minamo/cheer-1.mp3"
            },
            {
              "text": "シール きらきら～。 うみの ほうせき みたい",
              "file": "audio/voice/girl-minamo/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-flora": {
        "events": {
          "hello": [
            {
              "text": "はじめまして。 おはなと おはなし できるの",
              "file": "audio/voice/girl-flora/hello-1.mp3"
            },
            {
              "text": "はりねずみと おはなばたけから きたの",
              "file": "audio/voice/girl-flora/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "おはなが ね、 きょうも いい ひって いってるわ",
              "file": "audio/voice/girl-flora/tap-1.mp3"
            },
            {
              "text": "おみず のんだ？ おはなも おみずが すきなの",
              "file": "audio/voice/girl-flora/tap-2.mp3"
            },
            {
              "text": "はりねずみは ちくちく だけど、 こころは ふわふわ",
              "file": "audio/voice/girl-flora/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "おはなに あいさつ しながら いこうね",
              "file": "audio/voice/girl-flora/walk-1.mp3"
            },
            {
              "text": "てを つないで いこうね",
              "file": "audio/voice/girl-flora/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "まあ、 おはなが さいたみたい！",
              "file": "audio/voice/girl-flora/wear-1.mp3"
            },
            {
              "text": "とっても すてき。 にあってるわ",
              "file": "audio/voice/girl-flora/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "できたのね。 おはなも にっこり してるわ",
              "file": "audio/voice/girl-flora/cheer-1.mp3"
            },
            {
              "text": "おめでとう。 こころに おはなが さいたみたい",
              "file": "audio/voice/girl-flora/cheer-2.mp3"
            }
          ]
        }
      },
      "girl-nijika": {
        "events": {
          "hello": [
            {
              "text": "はじめまして…… にじの むこうから きたの",
              "file": "audio/voice/girl-nijika/hello-1.mp3"
            },
            {
              "text": "みんなを つなぐ にじを かけに きたよ",
              "file": "audio/voice/girl-nijika/hello-2.mp3"
            }
          ],
          "tap": [
            {
              "text": "ゆめの なかでも、 にじは みえるかな",
              "file": "audio/voice/girl-nijika/tap-1.mp3"
            },
            {
              "text": "くもの うえって、 ふかふか なんだよ",
              "file": "audio/voice/girl-nijika/tap-2.mp3"
            },
            {
              "text": "にじって、 みんなの いろで できてるの",
              "file": "audio/voice/girl-nijika/tap-3.mp3"
            }
          ],
          "walk": [
            {
              "text": "いっしょに あるこう。 そらまで いけそう",
              "file": "audio/voice/girl-nijika/walk-1.mp3"
            },
            {
              "text": "ペガサスと ふわっと ついて いくね",
              "file": "audio/voice/girl-nijika/walk-2.mp3"
            }
          ],
          "wear": [
            {
              "text": "わあ…… にじいろの ゆめ みたい",
              "file": "audio/voice/girl-nijika/wear-1.mp3"
            },
            {
              "text": "ふわふわ して、 とびたく なっちゃう",
              "file": "audio/voice/girl-nijika/wear-2.mp3"
            }
          ],
          "cheer": [
            {
              "text": "わあ、 そらに にじが かかったよ",
              "file": "audio/voice/girl-nijika/cheer-1.mp3"
            },
            {
              "text": "できたね。 ひかりが つながったみたい",
              "file": "audio/voice/girl-nijika/cheer-2.mp3"
            }
          ]
        }
      },
      "pianomouse": {
        "events": {
          "hello": [
            {
              "text": "いっしょに うたおう！ ぽろん",
              "file": "audio/voice/pianomouse/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "けんばんの うえを とことこ ぽろん",
              "file": "audio/voice/pianomouse/tap-1.mp3"
            },
            {
              "text": "ドの おとが すきなの ぽろん",
              "file": "audio/voice/pianomouse/tap-2.mp3"
            }
          ]
        }
      },
      "flamingo": {
        "events": {
          "hello": [
            {
              "text": "こんにちは！ かたあしで ごあいさつ ひらりん",
              "file": "audio/voice/flamingo/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "ピンクは ごはんの いろなの ひらりん",
              "file": "audio/voice/flamingo/tap-1.mp3"
            },
            {
              "text": "かたあしで ねるのが とくい ひらりん",
              "file": "audio/voice/flamingo/tap-2.mp3"
            }
          ]
        }
      },
      "hamster": {
        "events": {
          "hello": [
            {
              "text": "ほっぺに たね いっぱい！ もきゅ",
              "file": "audio/voice/hamster/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "まわしぐるま くるくる、 たのしい もきゅ",
              "file": "audio/voice/hamster/tap-1.mp3"
            },
            {
              "text": "ほっぺの なかは ひみつ もきゅ",
              "file": "audio/voice/hamster/tap-2.mp3"
            }
          ]
        }
      },
      "seal": {
        "events": {
          "hello": [
            {
              "text": "ごろーん。 よろしくね ぷかり",
              "file": "audio/voice/seal/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "ひなたで ごろごろ、 しあわせ ぷかり",
              "file": "audio/voice/seal/tap-1.mp3"
            },
            {
              "text": "およぐのは とくい なんだ ぷかり",
              "file": "audio/voice/seal/tap-2.mp3"
            }
          ]
        }
      },
      "hedgehog": {
        "events": {
          "hello": [
            {
              "text": "はじめまして。 なかよく してね ちくりん",
              "file": "audio/voice/hedgehog/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "まるまると、 ボール みたいでしょ ちくりん",
              "file": "audio/voice/hedgehog/tap-1.mp3"
            },
            {
              "text": "おはなの においが すき ちくりん",
              "file": "audio/voice/hedgehog/tap-2.mp3"
            }
          ]
        }
      },
      "pegasus": {
        "events": {
          "hello": [
            {
              "text": "くもの うえから きたよ！ ふぁさっ",
              "file": "audio/voice/pegasus/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "はねの おと、 きこえた？ ふぁさっ",
              "file": "audio/voice/pegasus/tap-1.mp3"
            },
            {
              "text": "そらは ひろいよ。 いっしょに とぼう ふぁさっ",
              "file": "audio/voice/pegasus/tap-2.mp3"
            }
          ]
        }
      },
      "parakeet": {
        "events": {
          "hello": [
            {
              "text": "ピアノの おとが きこえて、 あいに きたよ ぴぴっ",
              "file": "audio/voice/parakeet/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "ラララ、 いっしょに うたおう ぴぴっ",
              "file": "audio/voice/parakeet/tap-1.mp3"
            },
            {
              "text": "あめの おとも おんがくに きこえるの ぴぴっ",
              "file": "audio/voice/parakeet/tap-2.mp3"
            }
          ]
        }
      },
      "penguin": {
        "events": {
          "hello": [
            {
              "text": "ダンスの ステップが きこえて、 あいに きたよ ぺたぺた",
              "file": "audio/voice/penguin/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "いち、 に、 くるりん！ ぺたぺた",
              "file": "audio/voice/penguin/tap-1.mp3"
            },
            {
              "text": "こおりの うえでも おどれるよ ぺたぺた",
              "file": "audio/voice/penguin/tap-2.mp3"
            }
          ]
        }
      },
      "babydragon": {
        "events": {
          "hello": [
            {
              "text": "ククの こえが きこえて、 あいに きたよ ぽっ",
              "file": "audio/voice/babydragon/hello-1.mp3"
            }
          ],
          "tap": [
            {
              "text": "ほしを かぞえよう。 いち、 に、 さん ぽっ",
              "file": "audio/voice/babydragon/tap-1.mp3"
            },
            {
              "text": "ひのこが パチパチ、 かぞえきれるかな ぽっ",
              "file": "audio/voice/babydragon/tap-2.mp3"
            }
          ]
        }
      }
    }
  };

  if (typeof module === "object" && module.exports) module.exports = root.StampSoundData;
})(typeof window !== "undefined" ? window : globalThis);
