<?php

namespace huseyinfiliz\PrivateProfile\Api;

use Flarum\User\User;

/**
 * User models shared by the privacy checks for one GET request.
 */
final class PrivacyUsers
{
    /** @var array<int, User|null> */
    private array $users = [];

    public function remember(User $user): void
    {
        // Partial or unsaved preferences must never decide access.
        if ($user->exists && isset($user->id) && array_key_exists('preferences', $user->getAttributes()) && ! $user->isDirty(['id', 'preferences'])) {
            $this->users[$user->id] = clone $user;
        }
    }

    /** @return array<int, User|null> */
    public function resolve(array $ids): array
    {
        $requested = array_fill_keys($ids, null);
        $missing = array_diff_key($requested, $this->users);
        if ($missing) {
            // Sparse fieldsets and third-party resources may skip user serialization.
            $this->users += $missing;
            foreach (User::whereIn('id', array_keys($missing))->get() as $user) {
                $this->users[$user->id] = $user;
            }
        }

        return array_intersect_key($this->users, $requested);
    }
}
