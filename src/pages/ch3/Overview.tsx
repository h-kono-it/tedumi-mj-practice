import { Callout, Card, Heading, Lead, Table, numCell } from '../../components/ui'
import styles from './Overview.module.css'

export function Overview() {
  return (
    <>
      <Card>
        <Heading no="3.0">大まかな計算方法</Heading>
        <Lead>点数計算は暗算の勝負ではなく、決まった順番をなぞる作業です。まず全体の流れをつかみます。</Lead>

        <p>
          ネット麻雀では和了ボタンを押せば点棒が動きます。手積みではこれを自分でやります。
          いきなり符を数え始めると迷子になるので、次の順番で進めてください。
        </p>

        <ol className={styles.flow}>
          <li className={styles.step}>
            <div className={styles.stepTitle}>手を4面子1雀頭に分ける</div>
            <div className={styles.stepBody}>
              <p>
                順子・刻子が4つと、雀頭（対子）が1つ。この形が見えないと符も役も数えられません。
                七対子と国士無双だけはこの形にならない例外です。
              </p>
            </div>
          </li>

          <li className={styles.step}>
            <div className={styles.stepTitle}>役を数えて飜を出す</div>
            <div className={styles.stepBody}>
              <p>
                リーチ、タンヤオ、役牌…と数え、ドラを足します。
                <strong>役が1つもなければ和了れません</strong>。ドラは役ではないので、ドラだけでは和了れない点に注意。
              </p>
              <a className={styles.stepLink} href="#/3-1">
                → 3.1 飜数計算へ
              </a>
            </div>
          </li>

          <li className={styles.step}>
            <div className={styles.stepTitle}>符を数える</div>
            <div className={styles.stepBody}>
              <p>
                20符から始めて、刻子・雀頭・待ちの形・ツモかロンかで足していき、最後に10符単位に切り上げます。
                <strong>4飜以上なら符を数えなくても点数が変わらない</strong>ことが多いので、先に飜を数えるのが早道です。
              </p>
              <a className={styles.stepLink} href="#/3-2">
                → 3.2 符計算へ
              </a>
            </div>
          </li>

          <li className={styles.step}>
            <div className={styles.stepTitle}>符と飜から基本点を出す</div>
            <div className={styles.stepBody}>
              <p>基本点という中間の数を出します。実戦では下の早見表を覚えてしまうほうが速いです。</p>
              <a className={styles.stepLink} href="#/3-3">
                → 3.3 点数計算へ
              </a>
            </div>
          </li>

          <li className={styles.step}>
            <div className={styles.stepTitle}>親か子か、ツモかロンかで配る</div>
            <div className={styles.stepBody}>
              <p>
                同じ手でも、親なら1.5倍。ツモなら3人から、ロンなら1人から受け取ります。
                最後に積み棒と供託を足して、ようやく点棒が動きます。
              </p>
              <a className={styles.stepLink} href="#/3-4">
                → 3.4 誰にいくら？へ
              </a>
            </div>
          </li>
        </ol>

        <p>
          この5つを通しで練習するのが <a href="#/3-6">3.6 点数計算ドリル</a>、
          途中で引く表をまとめたのが <a href="#/3-5">3.5 点数表</a> です。
        </p>

        <Callout kind="local">
          <p>
            切り上げ満貫（30符4飜・60符3飜を8000点にする）を採用する場所があります。
            このサイトでは<strong>採用しない</strong>ルールで統一し、30符4飜は7700点として扱います。
          </p>
        </Callout>
      </Card>

      <Card>
        <Heading>基本点という考え方</Heading>
        <p>
          点数は符と飜から直接決まるのではなく、いったん<strong>基本点</strong>を出してから、親子とツモロンで倍率をかけます。
        </p>

        <div className={styles.formula}>基本点 = 符 × 2 の（飜 + 2）乗</div>

        <p>
          この基本点に、<strong>子のロンなら4倍、親のロンなら6倍</strong>をかけたものが支払額です。
          ツモの場合は分割して支払います。基本点が2000を超えたら満貫として2000で頭打ちになります。
        </p>

        <Table>
          <thead>
            <tr>
              <th>基本点</th>
              <th>呼び名</th>
              <th className={numCell}>子のロン</th>
              <th className={numCell}>親のロン</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={numCell}>2000</td>
              <td>満貫</td>
              <td className={numCell}>8000</td>
              <td className={numCell}>12000</td>
            </tr>
            <tr>
              <td className={numCell}>3000</td>
              <td>跳満（6〜7飜）</td>
              <td className={numCell}>12000</td>
              <td className={numCell}>18000</td>
            </tr>
            <tr>
              <td className={numCell}>4000</td>
              <td>倍満（8〜10飜）</td>
              <td className={numCell}>16000</td>
              <td className={numCell}>24000</td>
            </tr>
            <tr>
              <td className={numCell}>6000</td>
              <td>三倍満（11〜12飜）</td>
              <td className={numCell}>24000</td>
              <td className={numCell}>36000</td>
            </tr>
            <tr>
              <td className={numCell}>8000</td>
              <td>役満</td>
              <td className={numCell}>32000</td>
              <td className={numCell}>48000</td>
            </tr>
          </tbody>
        </Table>
      </Card>

      <Card>
        <Heading>実戦で効く覚え方</Heading>
        <p>
          毎回きちんと計算するのは大変です。実際には<strong>符は30符か40符がほとんど</strong>で、
          それ以外は決まった形しか出てきません。まずここだけ押さえると、卓上で止まらなくなります。
        </p>

        <div className={styles.cheat}>
          <div className={styles.cheatItem}>
            <div className={styles.cheatLabel}>平和ツモ</div>
            <div className={styles.cheatValue}>20符</div>
            <div className={styles.cheatNote}>これ以外に20符はない</div>
          </div>
          <div className={styles.cheatItem}>
            <div className={styles.cheatLabel}>七対子</div>
            <div className={styles.cheatValue}>25符</div>
            <div className={styles.cheatNote}>固定。数えない</div>
          </div>
          <div className={styles.cheatItem}>
            <div className={styles.cheatLabel}>平和ロン／喰いタン系</div>
            <div className={styles.cheatValue}>30符</div>
            <div className={styles.cheatNote}>いちばん多い</div>
          </div>
          <div className={styles.cheatItem}>
            <div className={styles.cheatLabel}>門前ロン＋刻子など</div>
            <div className={styles.cheatValue}>40符</div>
            <div className={styles.cheatNote}>次に多い</div>
          </div>
        </div>

        <p>そのうえで、よく出る点数だけ先に覚えてしまうのが近道です。</p>

        <Table>
          <thead>
            <tr>
              <th>子の和了</th>
              <th className={numCell}>1飜</th>
              <th className={numCell}>2飜</th>
              <th className={numCell}>3飜</th>
              <th className={numCell}>4飜</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>30符</th>
              <td className={numCell}>1000</td>
              <td className={numCell}>2000</td>
              <td className={numCell}>3900</td>
              <td className={numCell}>7700</td>
            </tr>
            <tr>
              <th>40符</th>
              <td className={numCell}>1300</td>
              <td className={numCell}>2600</td>
              <td className={numCell}>5200</td>
              <td className={numCell}>8000</td>
            </tr>
          </tbody>
        </Table>

        <p>
          親はこの<strong>1.5倍</strong>です。30符3飜なら子3900に対し親5800、40符3飜なら子5200に対し親7700。
          「1000・2000・3900・7700」と「1300・2600・5200・8000」の2列を覚えるだけで、日常の大半は足ります。
        </p>

        <Callout>
          <p>
            40符4飜が7700ではなく8000なのは、計算上の点数が満貫を超えて頭打ちになるためです。
            計算すると 40 × 2<sup>6</sup> = 2560 で、満貫の2000を超えています。
          </p>
        </Callout>
      </Card>
    </>
  )
}
