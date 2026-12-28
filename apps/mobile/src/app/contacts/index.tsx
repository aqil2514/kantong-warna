import { useMemo, useState } from "react";
import { View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { ScreenHeader } from "@/components/screen-header";
import { SearchBox } from "@/components/search-box";
import { ContactList } from "@/features/contacts/content/contact-list";
import { useContacts } from "@/features/contacts/content/use-contacts";

export default function ContactsPage() {
  const router = useRouter();
  const { contacts, isLoading } = useContacts();
  const [search, setSearch] = useState("");

  const filteredContacts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return contacts;
    return contacts.filter((contact) => contact.name.toLowerCase().includes(keyword));
  }, [contacts, search]);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 bg-neutral-50">
        <ScreenHeader title="Nama pihak" addLabel="Tambah nama pihak" onAdd={() => router.push("/contacts/new")} />

        <ContactList
          contacts={filteredContacts}
          header={<SearchBox label="Cari nama kontak" value={search} onChangeText={setSearch} />}
          isLoading={isLoading}
          hasAnyContact={contacts.length > 0}
          onPress={(id) => router.push({ pathname: "/contacts/[id]/edit", params: { id } })}
        />
      </View>
    </>
  );
}
