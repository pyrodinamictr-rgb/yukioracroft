const { ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const { EMOJILER } = require('./emojiler.js');

function navigasyonMenusuOlustur(aktifSayfa) {
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('evrensel_navigasyon')
            .setPlaceholder('Hızlı Erişim & Ekosistem Gezgini...')
            .addOptions([
                {
                    label: 'Profilim & Prestij',
                    description: 'Seviye, bakiye ve hesap özetini incele.',
                    value: 'nav_profil',
                    emoji: { id: EMOJILER.owner_holographic.id },
                    default: aktifSayfa === 'profil'
                },
                {
                    label: 'Çantam & Envanter',
                    description: 'Sahip olduğun özel eşyaları görüntüle ve kullan.',
                    value: 'nav_envanter',
                    emoji: { id: EMOJILER.kutu.id },
                    default: aktifSayfa === 'envanter'
                },
                {
                    label: 'Vegas Kumarhanesi',
                    description: 'Slot, Rulet, Blackjack ile şansını sına.',
                    value: 'nav_oyunlar',
                    emoji: { id: EMOJILER.chip_altin.id },
                    default: aktifSayfa === 'oyunlar'
                }
            ])
    );
}

module.exports = { navigasyonMenusuOlustur };
