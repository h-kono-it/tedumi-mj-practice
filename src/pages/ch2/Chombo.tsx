import type { ReactNode } from 'react'
import { Tile } from '../../components/Tile'
import { Callout, Card, Heading, Lead, TileRow } from '../../components/ui'
import styles from './Chombo.module.css'

/**
 * 2.0 よくあるチョンボ一覧。
 *
 * ネット麻雀では押せないボタンは光らず、枚数も点棒も自動なので、ここに挙げた事故は起きない。
 * 手積みでは全部が自分の手と口の責任になるので、読み物として一覧しておく。
 */

const FIG_SIZE = 34

function Fig({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.figRow}>
      <span className={styles.figLabel}>{label}</span>
      <div className={styles.figTiles}>
        <TileRow>{children}</TileRow>
      </div>
    </div>
  )
}

function Item({
  n,
  title,
  what,
  how,
  figure,
}: {
  n: number
  title: string
  what: ReactNode
  how: ReactNode
  figure?: ReactNode
}) {
  return (
    <article className={styles.item}>
      <h3 className={styles.itemTitle}>
        <span className={styles.itemNo}>{n}</span>
        {title}
      </h3>
      <dl className={styles.detail}>
        <dt>何が起きる</dt>
        <dd>{what}</dd>
        <dt>どう防ぐ</dt>
        <dd>{how}</dd>
      </dl>
      {figure && <div className={styles.fig}>{figure}</div>}
    </article>
  )
}

export function Chombo() {
  return (
    <>
      <Card>
        <Heading no="2.0">よくあるチョンボ一覧</Heading>
        <Lead>ネット麻雀では起こりようがなく、手積みでは普通に起こる事故を先に知っておく。</Lead>

        <p>
          ネット麻雀は、鳴けないときはボタンが光らず、手牌の枚数は勝手に揃い、リーチ棒も供託も自動で動く。
          手積みではそのすべてが自分の手と口で行われるので、
          <strong>ルールを知らないのではなく、手順を踏み外して起きる失敗</strong>が生まれる。
        </p>
        <p>
          以下は初めて手積みで打つ人がやりがちなものを、起きやすい順に並べたもの。
          どれも「牌に触る前に一拍おく」だけでほとんど防げる。
        </p>

        <Callout kind="local">
          <p>
            ここに書いた失敗の<strong>罰則の内容（チョンボ／アガリ放棄／注意だけ、点数の払い方）は、
            場所によって大きく違う</strong>。
            満貫払いのところ、親なら12000点・子なら8000点のところ、その局をやり直すところ、
            身内なら口頭注意で済ませるところまである。
          </p>
          <p>
            初めての卓では、打ち始める前に「チョンボはどうしますか」と一言確認しておくのが確実。
            このページは<strong>何が起きるか</strong>と<strong>どう防ぐか</strong>だけを扱い、罰則の額には踏み込まない。
          </p>
        </Callout>
      </Card>

      <Card>
        <h2 className={styles.groupTitle}>発声にまつわるもの</h2>

        <Item
          n={1}
          title="誤ロン・誤ツモ（アガっていないのにアガリを宣言する）"
          what={
            <>
              手が完成していないのに「ロン」と言ってしまう、
              あるいは形は完成していても<strong>役がない</strong>のにアガリを宣言してしまう。
              門前でリーチをかけずに、タンヤオもピンフもつかない手をロンする形が典型。
              手積みでは宣言した時点で勝負が止まるので、その場でチョンボになりやすい。
            </>
          }
          how={
            <>
              発声する前に<strong>「役は何か」を一度言葉にする</strong>。手牌を倒すのは、それからでよい。
              アガリ牌が出た瞬間に反射で声を出す癖がついていると、ここでつまずく。
            </>
          }
        />

        <Item
          n={2}
          title="発声と実際の鳴きが違う"
          what={
            <>
              「ポン」と言ったのに手牌から順子を出す、「チー」と言ったのに対子を出す、というずれ。
              麻雀は<strong>発声が先に効く</strong>ので、言ったとおりの鳴きができないと宣言そのものが成り立たない。
              上家の <Tile tile="3m" size={22} /> に「ポン」と言ったのに手牌が
              <Tile tile="4m" size={22} />
              <Tile tile="5m" size={22} /> しかない、といった見間違いで起こる。
            </>
          }
          how={
            <>
              <strong>手牌を見てから声を出す</strong>。他家に取られたくない焦りで先に発声すると、たいていこれになる。
              鳴きの宣言は捨て牌が河に置かれてからでも十分間に合う。
            </>
          }
          figure={
            <>
              <Fig label="上家の捨て牌">
                <Tile tile="3m" size={FIG_SIZE} />
              </Fig>
              <Fig label="「ポン」と言った">
                <Tile tile="4m" size={FIG_SIZE} mark="wrong" />
                <Tile tile="5m" size={FIG_SIZE} mark="wrong" />
              </Fig>
              <p className={styles.figNote}>
                この2枚では刻子にならない。ポンではなくチーだと分かっていれば防げた宣言ミス。
              </p>
            </>
          }
        />

        <Item
          n={3}
          title="先ヅモ"
          what={
            <>
              上家が牌を切り終える前に、自分が山から牌を取ってしまうこと。
              手が早いだけのつもりでも、<strong>他家がその捨て牌を鳴く機会を奪っている</strong>ので嫌われる。
              自分の手が読まれる（ツモる＝鳴かない、が伝わる）という実害もある。
            </>
          }
          how={
            <>
              上家の牌が<strong>河に置かれて手が離れてから</strong>、山に手を伸ばす。
              リズムが速い卓ほど、意識して一拍おく。
            </>
          }
        />
      </Card>

      <Card>
        <h2 className={styles.groupTitle}>手牌にまつわるもの</h2>

        <Item
          n={4}
          title="少牌・多牌（手牌の枚数が合わない）"
          what={
            <>
              配牌の取り方を間違える、ツモった牌を手に入れたまま切り忘れる、鳴いた後に打牌せずツモる、
              といった原因で手牌が13枚から外れる。多牌はアガれなくなり、少牌もアガれない。
              発覚するのは自分がアガろうとした瞬間や流局時なので、気づいたときにはもう遅い。
            </>
          }
          how={
            <>
              <strong>配牌が終わった時点で必ず数える</strong>。子は13枚（4枚×3＋1枚）、親は14枚。
              鳴いたら「晒した面子1つにつき手牌は3枚減る」。
              鳴いた直後は<strong>ツモらずにそのまま打牌する</strong>のを忘れない。
            </>
          }
          figure={
            <>
              <Fig label="ポンした後">
                <Tile tile="7z" size={FIG_SIZE} rotated />
                <Tile tile="7z" size={FIG_SIZE} />
                <Tile tile="7z" size={FIG_SIZE} />
              </Fig>
              <Fig label="残る手牌">
                {Array.from({ length: 10 }, (_, i) => (
                  <Tile key={i} size={FIG_SIZE} />
                ))}
              </Fig>
              <p className={styles.figNote}>
                晒した3枚＋手牌10枚＝13枚。この後ツモらずに1枚切って、手牌は10枚のまま次へ回す。
              </p>
            </>
          }
        />

        <Item
          n={5}
          title="食い替え"
          what={
            <>
              鳴いた牌と同じ牌、または鳴いて崩した待ちと同じ待ちの牌を、その直後に手牌から切ること。
              手の形が実質何も変わらないまま順番だけ進むので、ほとんどの場所で禁止されている。
              ネット麻雀では切れない牌が自動でロックされるため、存在自体を知らない人が多い。
            </>
          }
          how={
            <>
              鳴く前に<strong>「鳴いたら何を切るか」まで決めてから</strong>発声する。
              両面で鳴いたときは、<strong>鳴いた牌そのもの</strong>と<strong>反対側の筋の牌</strong>の2種類が切れなくなる。
            </>
          }
          figure={
            <>
              <Fig label="手牌">
                <Tile tile="2m" size={FIG_SIZE} />
                <Tile tile="3m" size={FIG_SIZE} />
                <Tile tile="4m" size={FIG_SIZE} />
              </Fig>
              <Fig label="上家の捨て牌をチー">
                <Tile tile="1m" size={FIG_SIZE} rotated />
                <Tile tile="2m" size={FIG_SIZE} />
                <Tile tile="3m" size={FIG_SIZE} />
              </Fig>
              <Fig label="切れない牌">
                <Tile tile="1m" size={FIG_SIZE} mark="wrong" caption="同じ牌" />
                <Tile tile="4m" size={FIG_SIZE} mark="wrong" caption="筋の食い替え" />
              </Fig>
              <p className={styles.figNote}>
                <Tile tile="4m" size={22} /> を切ると <Tile tile="2m" size={22} />
                <Tile tile="3m" size={22} /> の待ちに戻ってしまい、鳴く前と同じ形になる。だから切れない。
              </p>
            </>
          }
        />

        <Item
          n={6}
          title="牌をこぼす・山を崩す"
          what={
            <>
              手牌を倒して他家に見せてしまう、腕が当たって山を崩す、ツモった牌を落とす。
              見えてしまった牌は、その後ずっと打ちづらさとして残る。
              山を崩して<strong>元の順序に戻せなかった場合</strong>は、その局が続けられなくなる。
            </>
          }
          how={
            <>
              手牌は寝かせ気味に持ち、山の上に腕を通さない。牌を取るときは真上から。
              崩したときは<strong>勝手に直さず、まず全員に声をかける</strong>。
              自分だけで積み直すと、順序が変わったかどうかを誰も確認できなくなる。
            </>
          }
        />
      </Card>

      <Card>
        <h2 className={styles.groupTitle}>リーチと点棒にまつわるもの</h2>

        <Item
          n={7}
          title="ノーテンリーチ"
          what={
            <>
              テンパイしていないのにリーチをかけてしまうこと。
              リーチした以上ツモ切りしかできないので手は直らず、流局時に手牌を開けた瞬間に発覚する。
              「三面待ちのつもりが1枚足りない」「アガリ牌が自分の手の中に4枚ある」なども同じ扱いになる。
            </>
          }
          how={
            <>
              リーチ棒を出す前に、<strong>何が来ればアガリなのかを具体的な牌で確認する</strong>。
              待ちの牌が言えないうちは、まだリーチしない。
            </>
          }
        />

        <Item
          n={8}
          title="リーチ後に手牌を変えてしまう"
          what={
            <>
              リーチしたらツモ切り以外はできない。うっかり手の中の牌と入れ替えて切る、
              並びが気になって手牌を並べ替える、といった動作もリーチ後は認められない。
              暗槓ができるかどうかは<strong>待ちが変わらない場合に限る</strong>のが標準だが、扱いは場所で分かれる。
            </>
          }
          how={
            <>
              リーチした牌は<strong>横向きに置いて</strong>、以降はツモった牌をそのまま河へ。
              手牌には触らない。並べ替えたいなら、リーチする前に済ませておく。
            </>
          }
        />

        <Item
          n={9}
          title="供託・本場の取り違え"
          what={
            <>
              リーチ棒を出し忘れる、逆に2本出す、アガった人が卓の中央の供託を回収し忘れる、
              積み棒（本場）の本数を数え間違える。
              手積みでは点棒の位置がそのまま記録なので、置き場所を間違えると後から復元できない。
            </>
          }
          how={
            <>
              リーチは<strong>「リーチ」と発声 → 牌を横向き → 1000点棒を卓の中央に出す</strong>の順で毎回同じ動作にする。
              供託は誰かがアガるまで動かさない。
              アガった人は<strong>点数のやりとりの前に、まず中央の供託を全部取る</strong>。
              本場を示す100点棒は親の右手前に置き、供託とは離しておく。
            </>
          }
        />
      </Card>

      <Card>
        <h2 className={styles.groupTitle}>結局のところ</h2>
        <p>ここまでの9つは、次の3つの習慣でほとんど消える。</p>
        <ol className={styles.habits}>
          <li>
            <strong>声を出す前に手牌を見る</strong>。ロン・ツモ・ポン・チーは、確認してから宣言しても間に合う
          </li>
          <li>
            <strong>配牌と鳴きの直後に枚数を数える</strong>。13枚に戻っているかだけ見ればよい
          </li>
          <li>
            <strong>点棒と牌は、動かす前に一度止まる</strong>。触ってしまってからでは戻せない
          </li>
        </ol>
        <Callout kind="note">
          やってしまったときに一番よくないのは、黙って進めること。
          気づいた時点で申告すれば、たいていはその場の判断で穏当に収まる。
        </Callout>
      </Card>
    </>
  )
}
