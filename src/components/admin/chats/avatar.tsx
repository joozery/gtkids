/* eslint-disable @next/next/no-img-element -- profile pictures come from LINE / Meta CDNs */
import { CHANNELS, ChannelIcon } from "./channels";
import { initial, type Conversation } from "./chat-types";
import styles from "./chats.module.css";

export function Avatar({ conv, size = 46 }: { conv: Pick<Conversation, "name" | "pictureUrl" | "channel">; size?: number }) {
  return (
    <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {conv.pictureUrl ? <img src={conv.pictureUrl} alt="" /> : <span>{initial(conv.name)}</span>}
      <span className={styles.channelDot} title={CHANNELS[conv.channel].label}>
        <ChannelIcon channel={conv.channel} size={Math.round(size * 0.3)} />
      </span>
    </span>
  );
}
